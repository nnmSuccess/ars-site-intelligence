const textEncoder = new TextEncoder();
const COOKIE = 'ars_session';
const iterations = 100000;
const roles = ['admin', 'operator', 'viewer'];
const error = (status, message) => { throw Object.assign(new Error(message), {status}); };
const hex = bytes => [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g) || [], x => parseInt(x, 16));
export const tokenHash = async token => hex(await crypto.subtle.digest('SHA-256', textEncoder.encode(token)));
const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:unhex(salt), iterations}, key, 256));
}
export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 14 || password.length > 256) error(400, 'Use a password of 14–256 characters.');
  const salt = randomToken();
  return `pbkdf2-sha256$${iterations}$${salt}$${await derive(password, salt)}`;
}
export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || password.length > 256) return false;
  const [algorithm, count, salt, expected] = stored.split('$');
  if (algorithm !== 'pbkdf2-sha256' || Number(count) !== iterations || !/^[a-f0-9]{64}$/.test(salt || '') || !/^[a-f0-9]{64}$/.test(expected || '')) return false;
  const actual = await derive(password, salt);
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return difference === 0;
}
export function normalizeEmail(value) {
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) error(400, 'Enter a valid email address.');
  return value.trim().toLowerCase();
}
export async function bootstrapAdmin(env) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  if (await env.DB.prepare('SELECT id FROM users LIMIT 1').first()) return;
  const email = normalizeEmail(env.ADMIN_EMAIL), hash = await hashPassword(env.ADMIN_PASSWORD);
  await env.DB.prepare("INSERT INTO users (id,email,password_hash,role,created_at) SELECT ?,?,?,'admin',? WHERE NOT EXISTS (SELECT 1 FROM users) ON CONFLICT DO NOTHING")
    .bind(crypto.randomUUID(), email, hash, new Date().toISOString()).run();
}
const sessionToken = req => (req.headers.get('cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
export async function authenticatedUser(req, env) {
  if (env.LOCAL_TRUSTED === true) return {id:'local', email:'local@localhost', role:'admin'};
  const token = sessionToken(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return await env.DB.prepare('SELECT users.id,users.email,users.role FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>? AND users.disabled=0')
    .bind(await tokenHash(token), new Date().toISOString()).first();
}
const cookie = (req, token, age) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
// Called only after the shared API parser and same-origin checks.
export async function authRoute(req, env, user, input) {
  const path = new URL(req.url).pathname;
  if (path === '/api/auth/me' && req.method === 'GET') {
    if (!user) error(401, 'Sign in to access the dashboard.');
    return {body:{user}};
  }
  if (path === '/api/auth/login' && req.method === 'POST') {
    await bootstrapAdmin(env);
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase().slice(0,254) : '';
    const key = await tokenHash((req.headers.get('cf-connecting-ip') || 'local') + ':' + email);
    const now = new Date().toISOString(), expires = new Date(Date.now() + 15 * 60000).toISOString();
    const attempt = await env.DB.prepare('INSERT INTO login_attempts (key,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END, expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING attempts')
      .bind(key, expires, now, now).first();
    if (attempt.attempts > 10) error(429, 'Too many sign-in attempts. Try again in 15 minutes.');
    const account = await env.DB.prepare('SELECT * FROM users WHERE email=? AND disabled=0').bind(email).first();
    // Derive a dummy hash for unknown accounts to avoid an immediate timing oracle.
    const valid = await verifyPassword(input.password, account?.password_hash || `pbkdf2-sha256$${iterations}$${'0'.repeat(64)}$${'0'.repeat(64)}`);
    if (!account || !valid) error(401, 'Email or password is incorrect.');
    const token = randomToken();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
      env.DB.prepare('DELETE FROM login_attempts WHERE expires_at<=? OR key=?').bind(now, key),
      env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await tokenHash(token), account.id, new Date(Date.now()+12*3600000).toISOString())
    ]);
    return {body:{user:{id:account.id,email:account.email,role:account.role}}, headers:{'Set-Cookie':cookie(req, token, 43200)}};
  }
  if (!user) error(401, 'Sign in to access the dashboard.');
  if (path === '/api/auth/password' && req.method === 'POST') {
    const account=await env.DB.prepare('SELECT * FROM users WHERE id=? AND disabled=0').bind(user.id).first();
    if(!account || !await verifyPassword(input.currentPassword,account.password_hash))error(401,'Current password is incorrect.');
    const hash=await hashPassword(input.newPassword);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(hash,user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id)
    ]);
    return {body:{ok:true},headers:{'Set-Cookie':cookie(req,'',0)}};
  }
  if (path === '/api/auth/logout' && req.method === 'POST') {
    const token = sessionToken(req);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await tokenHash(token)).run();
    return {body:{ok:true}, headers:{'Set-Cookie':cookie(req, '', 0)}};
  }
  if (path === '/api/auth/users') {
    if (user.role !== 'admin') error(403, 'Administrator access is required.');
    if (req.method === 'GET') return {body:{users:(await env.DB.prepare('SELECT id,email,role,disabled,created_at FROM users ORDER BY email').all()).results}};
    if (req.method === 'POST') {
      const email = normalizeEmail(input.email);
      if (!roles.includes(input.role)) error(400, 'Choose admin, operator or viewer.');
      const hash = await hashPassword(input.password);
      const result = await env.DB.prepare('INSERT INTO users (id,email,password_hash,role,created_at) VALUES (?,?,?,?,?) ON CONFLICT(email) DO NOTHING')
        .bind(crypto.randomUUID(), email, hash, input.role, new Date().toISOString()).run();
      if (!result.meta.changes) error(409, 'That email already has an account.');
      return {body:{ok:true}, status:201};
    }
    if (req.method === 'PATCH') {
      if (!roles.includes(input.role) || ![true,false].includes(input.disabled)) error(400, 'Choose a valid role and enabled state.');
      const result = await env.DB.prepare("UPDATE users SET role=?,disabled=? WHERE id=? AND (role!='admin' OR disabled=1 OR (?='admin' AND ?=0) OR (SELECT COUNT(*) FROM users WHERE role='admin' AND disabled=0)>1)")
        .bind(input.role, Number(input.disabled), input.id, input.role, Number(input.disabled)).run();
      if (!result.meta.changes) error(409, 'Account not found or this change would disable the last administrator.');
      return {body:{ok:true}};
    }
  }
  error(404, 'Authentication endpoint or method not found.');
}
export function requireRole(user, allowed) {
  if (!user) error(401, 'Sign in to access the dashboard.');
  if (!allowed.includes(user.role)) error(403, 'Your role does not allow this action.');
}
