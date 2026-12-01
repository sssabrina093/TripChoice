import app from './src/app.js';
import {pool} from './src/db.js';
import {loadAccount,saveAccount} from '../frontend/src/accountData.js';
import {request} from '../frontend/src/api.js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const email=`adapter-test-${randomUUID()}@example.com`;
const server=app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const originalFetch=globalThis.fetch;
globalThis.fetch=(url,options)=>originalFetch(`http://127.0.0.1:${server.address().port}${url}`,options);
try{
  const {token}=await request('/auth/register',null,'POST',{email,password:'Adapter-test-12345',displayName:'Adapter test'});

  const child=spawnSync(process.execPath,['--input-type=module','-e',`import {requireUser} from './src/auth.js';import {pool} from './src/db.js';const req={headers:{authorization:'Bearer '+process.env.TEST_TOKEN}};const res={set(){return this},status(){throw Error('Session lost after restart')}};try{await requireUser(req,res,()=>{});if(!req.user)throw Error('Missing user')}finally{await pool.end()}`],{cwd:new URL('.',import.meta.url),env:{...process.env,TEST_TOKEN:token},encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
  await request('/visited',token,'POST',{name:'Hong Kong',countryCode:'HK'});
  await request('/visited',token,'POST',{name:'Hong Kong',countryCode:'HK'});
  const visits=await request('/visited',token);assert.equal(visits.destinations.length,1);
  const catalog=await request('/places');
  const places=catalog.places.map(p=>({...p,id:`db-${p.id}`,databaseId:p.id}));
  const state=await loadAccount(token,places);
  assert.deepEqual(state.visited,['Hong Kong']);
  assert.equal(state.saved.length,0);assert.equal(state.trip.id,null);
  state.trip={id:randomUUID(),name:'Frontend round trip',start:'2026-12-10'};
  state.days=[[{id:places[0].id,time:'09:30',transport:'Walking'}],[]];
  state.saved=[places[0].id];state.notes[places[0].id]='A saved note';
  state.budget=500;state.expenses=[{name:'Tickets',planned:30,actual:25}];
  await saveAccount(token,state,places,()=>{});
  const loaded=await loadAccount(token,places);
  assert.equal(loaded.trip.start,'2026-12-10');assert.equal(loaded.days.length,2);
  assert.equal(loaded.days[0][0].time,'09:30');assert.equal(loaded.budget,500);
  assert.equal(loaded.expenses[0].actual,25);assert.equal(loaded.notes[places[0].id],'A saved note');
  loaded.saved=[];loaded.days[0]=[];
  await saveAccount(token,loaded,places,()=>{});
  const again=await loadAccount(token,places);
  assert.equal(again.saved.length,0);assert.equal(again.days[0].length,0);
  await request('/visited/'+visits.destinations[0].id,token,'DELETE');
  assert.equal((await request('/visited',token)).destinations.length,0);
  await request('/auth/logout',token,'POST');
  await assert.rejects(()=>request('/auth/me',token),/Sign in required/);
  console.log('PASS: frontend adapter → API → MySQL → reload, date, stops, budget, saved notes and removal');
}finally{
  globalThis.fetch=originalFetch;
  await pool.execute('DELETE FROM users WHERE email=?',[email]);
  await new Promise(resolve=>server.close(resolve));await pool.end();
}
