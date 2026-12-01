import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
function metrics(samples){const s=[...samples].sort((a,b)=>a-b);return {median_ms:s[Math.ceil(s.length*.5)-1],p95_ms:s[Math.ceil(s.length*.95)-1],min_ms:s[0],max_ms:s.at(-1)}}
export async function readLoad(pool,query){
 const results=[];
 for(const clients of [1,5,10]){
  const trials=[];
  for(let trial=1;trial<=3;trial++){

   await Promise.all(Array.from({length:clients},async()=>{for(let i=0;i<25;i++)await pool.execute(query.sql,query.params)}));
   const samples=[];let completed=0;const started=performance.now();
   await Promise.all(Array.from({length:clients},async()=>{while(performance.now()-started<3000){const t=performance.now();const [rows]=await pool.execute(query.sql,query.params);samples.push(performance.now()-t);assert.equal(rows.length,6);completed++}}));
   const elapsed=performance.now()-started;
   trials.push({trial,requests:completed,elapsed_ms:elapsed,throughput_queries_per_second:completed/(elapsed/1000),...metrics(samples),samples_ms:samples,errors:0});
   console.log(`Load ${clients} clients trial ${trial}: ${completed} requests, ${(completed/(elapsed/1000)).toFixed(1)} queries/s`);
  }
  const qps=trials.map(t=>t.throughput_queries_per_second).sort((a,b)=>a-b),all=trials.flatMap(t=>t.samples_ms);
  results.push({clients,pool_connections:5,trial_count:3,target_duration_ms_per_trial:3000,requests:all.length,throughput_queries_per_second:qps[1],throughput_min:qps[0],throughput_max:qps[2],...metrics(all),errors:0,trials});
 }
 return results;
}
