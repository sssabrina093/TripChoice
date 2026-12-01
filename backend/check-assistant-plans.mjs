import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import express from 'express';
import app from './src/app.js';
import {pool} from './src/db.js';
import {createAssistantRouter,deepseekReply} from './src/assistant.js';
import {validatePlan,createPlanStore,saveAssistantPlan} from './src/assistantPlans.js';

let generated;
const [catalogue]=await pool.query('SELECT id,destination_id,name FROM places ORDER BY id LIMIT 10');
assert.ok(catalogue.length>=2,'Seed at least two places before testing.');
const places=catalogue.filter(p=>p.destination_id===catalogue[0].destination_id).slice(0,2);
const plan={name:'AI integration test',destination_id:places[0].destination_id,budget:750,days:places.map(p=>({items:[{place_id:p.id,arrival_time:'10:00',transport:'Walking',note:'Estimated schedule'}]}))};
generated=plan;
const host=express();host.use(express.json());
host.use('/api/assistant',createAssistantRouter({getConfig:()=>({apiKey:'not-a-real-key'}),loadCatalogue:async()=>catalogue,reply:async()=>({reply:'Review this itinerary.',plan:generated,truncated:false})}));
host.use(app);
host.use((err,req,res,next)=>res.status(err.status||500).json({error:err.status?err.message:'Request failed'}));
const server=host.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base='http://127.0.0.1:'+server.address().port,emails=[];
async function call(path,method,body,token,status=200){
  const response=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();assert.equal(response.status,status,JSON.stringify(result));return result;
}
try{
  const users=[];
  for(let i=0;i<2;i++){
    const email='assistant-test-'+randomUUID()+'@example.com';emails.push(email);
    users.push(await call('/auth/register','POST',{email,password:'Assistant-Test-123!',displayName:'Assistant test'},null,201));
  }
  const [owner,other]=users,question={messages:[{role:'user',content:'Plan two days in Hong Kong.'}]};
  const answer=await call('/assistant/chat','POST',question,owner.token);
  assert.equal(answer.proposal.days[0].items[0].name,places[0].name);
  assert.equal((await call('/trips','GET',null,owner.token)).trips.length,0,'Generating must never save');
  const path='/assistant/plans/'+answer.proposal.id+'/confirm',body={confirmed:true,start_date:'2026-12-12'};
  await call(path,'POST',body,null,401);
  await call(path,'POST',body,other.token,410);
  await call(path,'POST',{start_date:body.start_date},owner.token,400);
  await call(path,'POST',{...body,start_date:'2026-02-30'},owner.token,400);
  const results=await Promise.all(Array.from({length:3},()=>call(path,'POST',{...body,plan:{name:'Tampered'},user_id:other.user.id},owner.token,201)));
  assert.ok(results.every(r=>r.id===results[0].id),'Retries must create exactly one trip');
  const listing=await call('/trips','GET',null,owner.token);assert.equal(listing.trips.length,1);assert.equal(listing.trips[0].name,plan.name);
  const saved=await call('/trips/'+results[0].id,'GET',null,owner.token);
  assert.equal(saved.days.length,plan.days.length);assert.equal(saved.days[0].items[0].place_id,places[0].id);
  assert.equal(saved.days[0].items[0].arrival_time,'10:00:00');assert.equal(saved.trip.budget,750);
  await call('/trips/'+results[0].id,'GET',null,other.token,404);
  await call(path,'POST',{...body,start_date:'2026-12-13'},owner.token,409);
  const checked=validatePlan(plan,catalogue);
  for(const invalid of [{...plan,budget:-1},{...plan,days:[{items:[{...plan.days[0].items[0],place_id:999999999}]}]},{...plan,days:[{items:[...plan.days[0].items,...plan.days[0].items]}]}])assert.throws(()=>validatePlan(invalid,catalogue));

  const broken=structuredClone(checked);broken.days.at(-1).items[0].place_id=999999999;
  await assert.rejects(()=>saveAssistantPlan(owner.user.id,broken,{start_date:'2026-12-20',end_date:'2026-12-21'}));
  assert.equal((await call('/trips','GET',null,owner.token)).trips.length,1);
  let now=0,saves=0;const store=createPlanStore({now:()=>now,save:async()=>{saves++;throw new Error('Simulated database failure')}});
  const draft=store.offer(owner.user.id,checked);
  await assert.rejects(()=>store.confirm(owner.user.id,draft.id,body));
  await assert.rejects(()=>store.confirm(owner.user.id,draft.id,body));assert.equal(saves,2,'Failed transactions may be retried');
  now=3600001;await assert.rejects(()=>store.confirm(owner.user.id,draft.id,body),{status:410});
  const sdk=await deepseekReply({messages:question.messages,context:'',catalogue,apiKey:'fake',model:'deepseek-flash',providerFetch:async()=>Response.json({id:'mock',object:'chat.completion',created:1,model:'deepseek-flash',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({reply:'Please review.',plan})}}],usage:{prompt_tokens:10,completion_tokens:20,total_tokens:30}})});
  assert.deepEqual(validatePlan(sdk.plan,catalogue),checked);
  console.log('PASS: proposal preview without writes, explicit approval, authentication, account isolation, input validation, concurrent retry deduplication, persisted days/stops/budget, atomic rollback, expiry and structured AI output.');
}finally{
  for(const email of emails)await pool.execute('DELETE FROM users WHERE email=?',[email]);
  await new Promise(r=>server.close(r));await pool.end();
}
