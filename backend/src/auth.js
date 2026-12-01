import {Router} from 'express';
import {randomBytes,scrypt as scryptCallback,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {pool} from './db.js';
const scrypt=promisify(scryptCallback);
export const auth=Router();
const attempts=new Map(),ttl=8*3600000;
setInterval(()=>{const now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k)},60000).unref();
auth.use((req,res,next)=>{
 if(req.method!=='POST')return next();
 const key=req.ip,now=Date.now();let a=attempts.get(key);
 if(!a||a.until<now){a={count:0,until:now+60000};attempts.set(key,a)}
 if(++a.count>20)return res.status(429).json({error:'Too many attempts. Try again in a minute.'});
 next();
});
const digest=s=>createHash('sha256').update(s).digest('hex');
function token(req){return req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]}
export async function requireUser(req,res,next){
 const t=token(req);
 if(!t)return res.status(401).json({error:'Sign in required'});
 const [[user]]=await pool.execute('SELECT u.id,u.email,u.display_name AS displayName,EXISTS(SELECT 1 FROM admin_users a WHERE a.user_id=u.id) AS isAdmin FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()',[digest(t)]);
 if(!user)return res.status(401).json({error:'Sign in required'});
 req.user=user;res.set('Cache-Control','no-store');next();
}
async function issue(res,user,status=200){
 const t=randomBytes(32).toString('hex');
 await pool.query('DELETE FROM sessions WHERE expires_at<=UTC_TIMESTAMP() LIMIT 1000');
 await pool.execute('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 8 HOUR))',[digest(t),user.id]);
 res.set('Cache-Control','no-store').status(status).json({user,token:t,expiresIn:ttl/1000});
}
function credentials(body){const email=body?.email,password=body?.password;return typeof email==='string'&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&typeof password==='string'&&password.length>=10&&password.length<=128;}
auth.post('/register',async(req,res)=>{
 if(!credentials(req.body)||typeof req.body.displayName!=='string'||!req.body.displayName.trim()||req.body.displayName.length>80)return res.status(400).json({error:'Provide a valid email, name, and a password of 10–128 characters.'});
 const salt=randomBytes(16).toString('hex'),hash=Buffer.from(await scrypt(req.body.password,salt,64)).toString('hex');
 const email=req.body.email.toLowerCase(),name=req.body.displayName.trim();
 const [r]=await pool.execute('INSERT INTO users(email,display_name,password_hash) VALUES(?,?,?)',[email,name,'scrypt:'+salt+':'+hash]);
 await issue(res,{id:r.insertId,email,displayName:name},201);
});
auth.post('/login',async(req,res)=>{
 if(!credentials(req.body))return res.status(401).json({error:'Invalid email or password'});
 const [rows]=await pool.execute('SELECT id,email,display_name,password_hash,EXISTS(SELECT 1 FROM admin_users a WHERE a.user_id=users.id) AS isAdmin FROM users WHERE email=?',[req.body.email.toLowerCase()]);
 const user=rows[0],parts=user?.password_hash.split(':')||[];
 const result=Buffer.from(await scrypt(req.body.password,parts[1]||'dummy-salt',64));
 const expected=Buffer.from(parts[2]||'00'.repeat(64),'hex');
 if(!user||parts[0]!=='scrypt'||expected.length!==result.length||!timingSafeEqual(result,expected))return res.status(401).json({error:'Invalid email or password'});
 await issue(res,{id:user.id,email:user.email,displayName:user.display_name,isAdmin:Boolean(user.isAdmin)});
});
auth.get('/me',requireUser,(req,res)=>res.set('Cache-Control','no-store').json({user:req.user}));
auth.patch('/me',requireUser,async(req,res)=>{
 const name=req.body?.displayName;
 if(typeof name!=='string'||!name.trim()||name.length>80)return res.status(400).json({error:'Display name must contain 1–80 characters.'});
 await pool.execute('UPDATE users SET display_name=? WHERE id=?',[name.trim(),req.user.id]);
 res.json({user:{...req.user,displayName:name.trim()}});
});
auth.post('/logout',async(req,res)=>{const t=token(req);if(t)await pool.execute('DELETE FROM sessions WHERE token_hash=?',[digest(t)]);res.sendStatus(204)});
