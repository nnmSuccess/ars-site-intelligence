const $ = s => document.querySelector(s);
const auth = $('#auth-screen');
async function request(path, method='GET', data) {
  const response = await fetch(path, {method, headers:{'X-ARS-Request':'dashboard',...(data?{'Content-Type':'application/json'}:{})}, ...(data?{body:JSON.stringify(data)}:{})});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
function signedIn(user) {
  window.ARS_USER = user;
  document.body.dataset.role = user.role;
  document.body.classList.remove('auth-locked');
  auth.hidden = true;
  $('#session-user').textContent = `${user.email} · ${user.role}`;
  $('#manage-users').hidden = user.role !== 'admin';
  $('#auth-password').value = '';
  document.dispatchEvent(new CustomEvent('ars:authenticated', {detail:user}));
}
function signedOut() {
  window.ARS_USER = null;
  document.body.classList.add('auth-locked');
  document.dispatchEvent(new CustomEvent('ars:page',{detail:'login'}));
  auth.hidden = false;
  $('#auth-email').focus();
}
document.addEventListener('ars:sign-in-required', signedOut);
$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('#login-submit');
  button.disabled = true;
  $('#login-error').textContent = '';
  try { signedIn((await request('/api/auth/login','POST',{email:$('#auth-email').value,password:$('#auth-password').value})).user); }
  catch(error) { $('#login-error').textContent = error.message; }
  finally { button.disabled = false; }
});
$('#logout').addEventListener('click', async () => {
  try { await request('/api/auth/logout','POST',{}); signedOut(); }
  catch(error) { $('#session-user').textContent = error.message; }
});
$('#change-password').addEventListener('click',()=>{$('#password-form').reset();$('#password-error').textContent='';$('#password-dialog').showModal();});
$('#password-close').addEventListener('click',()=>$('#password-dialog').close());
$('#password-form').addEventListener('submit',async event=>{
  event.preventDefault();const button=event.submitter;button.disabled=true;
  try{await request('/api/auth/password','POST',Object.fromEntries(new FormData(event.target)));$('#password-dialog').close();event.target.reset();signedOut();$('#login-error').textContent='Password changed. Sign in with your new password.';}
  catch(error){$('#password-error').textContent=error.message;}finally{button.disabled=false;}
});
async function loadUsers() {
  const {users} = await request('/api/auth/users');
  const rows = users.map(user => {
    const row = document.createElement('div'); row.className='account-row';
    const name = document.createElement('strong'); name.textContent=user.email;
    const role = document.createElement('select'); role.setAttribute('aria-label','Role for '+user.email);
    for (const value of ['admin','operator','viewer']) { const option=document.createElement('option');option.value=value;option.textContent=value;role.append(option); }
    role.value=user.role;
    const label=document.createElement('label'), enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=!user.disabled;label.append(enabled,document.createTextNode(' Enabled'));
    const save=document.createElement('button');save.className='btn btn-white';save.textContent='Update access';save.type='button';
    save.addEventListener('click',async()=>{save.disabled=true;try{await request('/api/auth/users','PATCH',{id:user.id,role:role.value,disabled:!enabled.checked});await loadUsers();$('#account-error').textContent='Access updated. Changes apply to existing sessions.';}catch(error){$('#account-error').textContent=error.message;}finally{save.disabled=false;}});
    row.append(name,role,label,save);return row;
  });
  $('#account-list').replaceChildren(...rows);
}
$('#manage-users').addEventListener('click',async()=>{ $('#accounts-dialog').showModal();try{await loadUsers();}catch(error){$('#account-error').textContent=error.message;} });
$('#accounts-close').addEventListener('click',()=>$('#accounts-dialog').close());
$('#account-form').addEventListener('submit',async event=>{
  event.preventDefault();const button=event.submitter;button.disabled=true;
  try{await request('/api/auth/users','POST',Object.fromEntries(new FormData(event.target)));event.target.reset();await loadUsers();$('#account-error').textContent='Account created.';}
  catch(error){$('#account-error').textContent=error.message;}finally{button.disabled=false;}
});
try { signedIn((await request('/api/auth/me')).user); } catch { signedOut(); }
