import app from './src/app.js';
import {pool} from './src/db.js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const emails=[],server=app.listen(0,'127.0.0.1',async()=>{
 const base='http://127.0.0.1:'+server.address().port;
 async function call(path,method='GET',body,token,status=200){
  const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
  assert.equal(r.status,status,path);return r.status===204?null:r.json();
 }
 try{
  const users=[];
  for(let i=0;i<2;i++){const email='tripchoice-test-'+randomUUID()+'@example.com';emails.push(email);users.push(await call('/api/auth/register','POST',{email,password:'Test-password-123!',displayName:'Integration test'},null,201))}
  const login=await call('/api/auth/login','POST',{email:emails[0],password:'Test-password-123!'});
  const token=login.token;
  const [[destination]]=await pool.query('SELECT id FROM destinations LIMIT 1');
  const body={name:'Integration trip',destination_id:destination.id,start_date:'2026-12-01',end_date:'2026-12-03'};
  const created=await call('/api/trips','POST',body,token,201);
  const path='/api/trips/'+created.id;
  assert.equal((await call(path,'GET',null,token)).days.length,3);
  await call(path,'GET',null,users[1].token,404);
  await call(path,'PUT',{...body,version:1,end_date:'2026-12-02'},users[1].token,404);
  await call(path,'PUT',{...body,version:1,end_date:'2026-12-02'},token);
  await call(path,'PUT',{...body,version:1},token,409);
  assert.equal((await call(path,'GET',null,token)).days.length,2);

  const [places]=await pool.execute('SELECT id FROM places WHERE destination_id=? ORDER BY id LIMIT 2',[destination.id]);
  const stops=places.map(p=>({place_id:p.id,arrival_time:'10:00',transport_mode_id:null}));
  await call(path+'/days/1/items','PUT',{version:2,items:stops},token);
  await call(path+'/days/1/items','PUT',{version:3,items:[...stops].reverse()},token);
  const updated=await call(path,'GET',null,token);
  assert.equal(updated.days[0].items[0].place_id,places.at(-1).id);
  await call(path+'/days/1/items','PUT',{version:4,items:[{place_id:999999999}]},token,400);
  assert.equal((await call(path,'GET',null,token)).days[0].items.length,stops.length);
  await call(path+'/budget','PUT',{version:4,budget:100,expenses:[{name:'Lunch',planned_amount:30,actual_amount:25}]},token);
  assert.equal((await call(path+'/budget','GET',null,token)).summary.remaining,75);
  await call(path+'/budget','GET',null,users[1].token,404);
  await call('/api/saved/'+places[0].id,'PUT',{note:'Rainy day'},token,204);
  assert.equal((await call('/api/saved','GET',null,users[1].token)).places.length,0);
  assert.equal((await call('/api/saved','GET',null,token)).places[0].note,'Rainy day');
  await call('/api/saved/'+places[0].id,'DELETE',{},token,204);
  await call('/api/saved/'+places[0].id,'PUT',{note:'Keep after deleting trip'},token,204);
  await call(path,'DELETE',{version:5},users[1].token,404);
  await call(path,'DELETE',{version:4},token,409);
  assert.equal((await call(path,'GET',null,token)).days.length,2);
  const dayIds=updated.days.map(day=>day.id);
  await call(path,'DELETE',{version:5},token,204);
  await call(path,'GET',null,token,404);
  assert.equal((await call('/api/trips','GET',null,token)).trips.length,0);
  assert.equal((await call('/api/saved','GET',null,token)).places[0].note,'Keep after deleting trip');
  for(const table of ['trip_days','expenses']){
   const [[row]]=await pool.execute(`SELECT COUNT(*) AS n FROM ${table} WHERE trip_id=?`,[created.id]);assert.equal(row.n,0);
  }
  for(const id of dayIds){const [[row]]=await pool.execute('SELECT COUNT(*) AS n FROM itinerary_items WHERE trip_day_id=?',[id]);assert.equal(row.n,0)}
  await call('/api/auth/logout','POST',{},token,204);
  await call('/api/auth/me','GET',null,token,401);
  console.log('PASS: registration, login, trip creation/days, ownership isolation, edit, stale-version rejection, deletion, logout, stop order, rollback, budget aggregation, private saved places');
 }catch(e){console.error(e);process.exitCode=1}finally{
  for(const email of emails)await pool.execute('DELETE FROM users WHERE email=?',[email]);
  server.close();await pool.end();
 }
});
