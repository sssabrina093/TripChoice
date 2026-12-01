import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import app from './src/app.js';
import {pool} from './src/db.js';
import {tripDocument,exportFilename} from '../frontend/src/tripExport.js';
const html=tripDocument({trip:{name:'<script>alert(1)</script>',start:'2026-12-31'},days:[[{id:'p',time:'10:00',transport:'Walking',note:'<img src=x onerror=alert(1)>'}],[]],budget:1000,expenses:[{name:'Lunch',planned:200,actual:150,categoryId:1}]},[{id:'p',name:'Park & garden',district:'Central'}],[{id:1,name:'Dining'}],true);
assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img'));assert.ok(html.includes('Park &amp; garden'));assert.ok(html.includes('2027-01-01'));assert.ok(html.includes('HK$850'));assert.ok(html.includes('Dining'));assert.ok(html.includes('Current draft'));assert.ok(html.includes('No stops planned'));assert.equal(exportFilename('a/b:c'),'a-b-c.html');
console.log('PASS: exported dates, budget, categories, empty days, draft label and HTML escaping');
const emails=[];const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
async function call(path,method='GET',body,token,status=200){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});const result=await r.json();assert.equal(r.status,status,JSON.stringify(result));return result}
try{
 const users=[];for(let i=0;i<2;i++){const email=`profile-test-${randomUUID()}@example.com`;emails.push(email);users.push(await call('/auth/register','POST',{email,password:'Profile-test-123!',displayName:'Before '+i},null,201))}
 const [a,b]=users;
 await call('/auth/me','PATCH',{displayName:'Unauthorized'},null,401);
 for(const displayName of ['', '   ', 'x'.repeat(81),null,42])await call('/auth/me','PATCH',{displayName},a.token,400);
 const updated=await call('/auth/me','PATCH',{displayName:'  旅行者 Alice  ',id:b.user.id,email:b.user.email,isAdmin:true},a.token);
 assert.equal(updated.user.displayName,'旅行者 Alice');assert.equal(updated.user.email,a.user.email);assert.equal(updated.user.isAdmin,0);
 assert.equal((await call('/auth/me','GET',undefined,b.token)).user.displayName,'Before 1');
 const logged=await call('/auth/login','POST',{email:a.user.email,password:'Profile-test-123!'});assert.equal(logged.user.displayName,'旅行者 Alice');
 const [[row]]=await pool.execute('SELECT display_name FROM users WHERE id=?',[a.user.id]);assert.equal(row.display_name,'旅行者 Alice');
 console.log('PASS: profile validation, user isolation, protected fields, database persistence and fresh login');
}finally{for(const email of emails)await pool.execute('DELETE FROM users WHERE email=?',[email]);await new Promise(r=>server.close(r));await pool.end()}
