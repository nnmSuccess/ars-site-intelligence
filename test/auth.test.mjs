import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../lib/sqlite.mjs';
import {handleApi} from '../lib/app.mjs';
import {hashPassword,verifyPassword} from '../lib/auth.mjs';
const password='test-only-long-password-492!';
function fixture(t){
  const db=openDatabase(':memory:');t.after(()=>db.close());
  const env={DB:db,ADMIN_EMAIL:'admin@ars.test',ADMIN_PASSWORD:password};
  const request=(path,method='GET',data,cookie='',headers={})=>handleApi(new Request('https://ars.test'+path,{method,headers:{Origin:'https://ars.test','X-ARS-Request':'dashboard','Content-Type':'application/json',Cookie:cookie,...headers},...(data?{body:JSON.stringify(data)}:{})}),env);
  const login=async(email='admin@ars.test')=>{const r=await request('/api/auth/login','POST',{email,password});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
  return {db,env,request,login};
}
test('password hashes are salted and reject incorrect values',async()=>{const a=await hashPassword(password),b=await hashPassword(password);assert.notEqual(a,b);assert.equal(await verifyPassword(password,a),true);assert.equal(await verifyPassword('wrong',a),false);await assert.rejects(()=>hashPassword('short'));});

test('password policy accepts eight characters and rejects seven or more than 256',async()=>{
  const eight='Test8!ab';
  assert.equal(await verifyPassword(eight,await hashPassword(eight)),true);
  await assert.rejects(()=>hashPassword('Test7!a'),{status:400,message:'Use a password of 8–256 characters.'});
  await assert.rejects(()=>hashPassword('a'.repeat(257)),{status:400});
});
test('login requires same origin, creates secure sessions and logout revokes them',async t=>{
  const {request,login,db}=fixture(t);
  assert.equal((await request('/api/auth/login','POST',{email:'admin@ars.test',password},'',{Origin:'https://evil.test'})).status,403);
  const cookie=await login();const me=await request('/api/auth/me','GET',null,cookie);assert.equal((await me.json()).user.role,'admin');
  const stored=await db.prepare('SELECT * FROM sessions').first();assert.equal(stored.token_hash.length,64);assert.ok(!cookie.includes(stored.token_hash));
  const response=await request('/api/auth/login','POST',{email:'admin@ars.test',password});assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);assert.match(response.headers.get('set-cookie'),/Secure/);
  assert.equal((await request('/api/auth/logout','POST',{},cookie)).status,200);assert.equal((await request('/api/events','GET',null,cookie)).status,401);
});
test('roles are enforced on API calls and disabled accounts lose existing sessions',async t=>{
  const {request,login}=fixture(t);const admin=await login();
  for(const role of ['operator','viewer'])assert.equal((await request('/api/auth/users','POST',{email:role+'@ars.test',password,role},admin)).status,201);
  const operator=await login('operator@ars.test'),viewer=await login('viewer@ars.test');
  assert.equal((await request('/api/events','GET',null,viewer)).status,200);
  assert.equal((await request('/api/export','GET',null,viewer)).status,200);
  const payload={eventId:'rbac-event',source:'webcam',plate:'ABC1234',recognizedPlate:'ABC1234',ocrText:'ABC1234',direction:'entry',occurredAt:'2026-11-15T12:00:00Z',confidence:.9,reviewed:true};
  assert.equal((await request('/api/poc/events','POST',payload,viewer)).status,403);
  assert.equal((await request('/api/poc/events','POST',payload,operator)).status,201);
  assert.equal((await request('/api/vehicles','POST',{plate:'ABC1234',name:'Site team',category:'Staff'},operator)).status,403);
  assert.equal((await request('/api/auth/users','GET',null,operator)).status,403);
  const {users}=await(await request('/api/auth/users','GET',null,admin)).json();
  const account=users.find(u=>u.role==='operator');
  assert.equal((await request('/api/auth/users','PATCH',{id:account.id,role:'viewer',disabled:false},admin)).status,200);
  assert.equal((await request('/api/poc/events','POST',payload,operator)).status,403);
  assert.equal((await request('/api/auth/users','PATCH',{id:account.id,role:'viewer',disabled:true},admin)).status,200);
  assert.equal((await request('/api/events','GET',null,operator)).status,401);
  assert.equal((await request('/api/auth/users','PATCH',{id:users.find(u=>u.role==='admin').id,role:'viewer',disabled:false},admin)).status,409);
});
test('unknown, forged and expired sessions fail closed and login attempts are bounded',async t=>{
  const {request,login,db}=fixture(t);await login();
  for(const cookie of ['', 'ars_session=forged','ars_session='+'a'.repeat(64)])assert.equal((await request('/api/auth/me','GET',null,cookie,{'oai-authenticated-user-id':'owner'})).status,401);
  const cookie=await login();await db.prepare("UPDATE sessions SET expires_at='2000-01-01T00:00:00Z'").run();assert.equal((await request('/api/auth/me','GET',null,cookie)).status,401);
  for(let i=0;i<10;i++)assert.equal((await request('/api/auth/login','POST',{email:'missing@ars.test',password:'wrong'})).status,401);
  assert.equal((await request('/api/auth/login','POST',{email:'missing@ars.test',password:'wrong'})).status,429);
});
test('first administrator initialization is idempotent and no passwords are returned',async t=>{
  const {request,login,env}=fixture(t);const cookie=await login();env.ADMIN_EMAIL='other@ars.test';await login();
  const result=await(await request('/api/auth/users','GET',null,cookie)).json();assert.equal(result.users.length,1);assert.ok(!JSON.stringify(result).includes('password'));
});
test('eight-character password change requires the old password and revokes every session',async t=>{
  const {request,login}=fixture(t);const first=await login(),second=await login();
  const newPassword='Test8!ab';
  assert.equal((await request('/api/auth/password','POST',{currentPassword:'wrong',newPassword},first)).status,401);
  assert.equal((await request('/api/auth/password','POST',{currentPassword:password,newPassword:'Test7!a'},first)).status,400);
  assert.equal((await request('/api/auth/password','POST',{currentPassword:password,newPassword},first)).status,200);
  for(const cookie of [first,second])assert.equal((await request('/api/auth/me','GET',null,cookie)).status,401);
  assert.equal((await request('/api/auth/login','POST',{email:'admin@ars.test',password})).status,401);
  assert.equal((await request('/api/auth/login','POST',{email:'admin@ars.test',password:newPassword})).status,200);
});
