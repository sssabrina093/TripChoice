
import {pool} from './src/db.js';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
const output=new URL('../output/evaluation/',import.meta.url);
await mkdir(output,{recursive:true});
const counted=['users','places','categories','trips','trip_days','itinerary_items','expenses','trip_members','place_reviews','saved_places','visited_destinations'];
async function counts(){const result={};for(const name of counted){const [[r]]=await pool.query(`SELECT COUNT(*) AS n FROM ${name}`);result[name]=r.n}return result}
function run(label,args,cwd){return new Promise(resolve=>{
 const started=performance.now();const p=spawn(process.execPath,args,{cwd:fileURLToPath(cwd),env:process.env,windowsHide:true});let log='';
 for(const s of [p.stdout,p.stderr])s.on('data',b=>{log+=b.toString()});
 p.on('error',e=>resolve({label,args,passed:false,error:e.message,log,duration_ms:performance.now()-started}));
 p.on('close',code=>resolve({label,args,passed:code===0,exit_code:code,log,duration_ms:performance.now()-started}));
})}
const result={recorded_at:new Date().toISOString(),environment:{os:os.type()+' '+os.release(),architecture:os.arch(),cpu:os.cpus()[0]?.model,memory_gib:Number((os.totalmem()/1024**3).toFixed(1)),node:process.version},tests:[],benchmarks:[]};
try{
 const [[server]]=await pool.query('SELECT VERSION() AS mysql_version');result.environment.mysql=server.mysql_version;
 result.counts_before=await counts();
 const suites=[['Trip and data integrity integration',['check-trips.mjs'],new URL('./',import.meta.url)],['Catalogue, reviews and collaboration integration',['check-features.mjs'],new URL('./',import.meta.url)],['Frontend data adapter round trip',['check-frontend.mjs'],new URL('./',import.meta.url)],['Profile and export integration',['check-profile-export.mjs'],new URL('./',import.meta.url)],['Trip deletion state unit tests',['--test','src/tripState.test.js'],new URL('../frontend/',import.meta.url)]];
 for(const [label,args,cwd] of suites){const r=await run(label,args,cwd);result.tests.push(r);console.log(`${r.passed?'PASS':'FAIL'}: ${label}`);await writeFile(new URL(`test-${result.tests.length}.log`,output),r.log);if(!r.passed)console.log(r.log.slice(-2500));}
 result.counts_after=await counts();result.row_counts_restored=JSON.stringify(result.counts_before)===JSON.stringify(result.counts_after);
 const [categories]=await pool.query('SELECT COUNT(*) AS n FROM categories');result.catalogue={places:result.counts_after.places,categories:categories[0].n};
 const queries=[
  {id:'Q1',name:'Museum category filter, first page',sql:`SELECT p.id,p.name,p.district FROM places p WHERE EXISTS(SELECT 1 FROM place_categories pc JOIN categories c ON c.id=pc.category_id WHERE pc.place_id=p.id AND c.name=?) ORDER BY p.id LIMIT 6 OFFSET 0`,params:['Museums']},
  {id:'Q2',name:'Attraction counts by category',sql:`SELECT c.id,c.name,COUNT(pc.place_id) AS place_count FROM categories c LEFT JOIN place_categories pc ON pc.category_id=c.id GROUP BY c.id,c.name ORDER BY c.id`,params:[]},
  {id:'Q3',name:'Attraction rating summaries',sql:`SELECT p.id,p.name,COUNT(r.user_id) AS review_count,ROUND(AVG(r.rating),1) AS average_rating FROM places p LEFT JOIN place_reviews r ON r.place_id=p.id GROUP BY p.id,p.name`,params:[]}
 ];
 result.method={warmup_executions:10,measured_executions:100,clients:1,connection:'one reused mysql2 connection',timing:'client-observed prepared SELECT round trip including result transfer; excludes HTTP, browser rendering and connection establishment',order:'Q1 then Q2 then Q3',quantiles:'nearest-rank',scale:'existing development catalogue; no synthetic scaling dataset',index_comparison:'none'};
 const db=await pool.getConnection();
 try{
  for(const q of queries){
   let rows;
   for(let i=0;i<result.method.warmup_executions;i++)[rows]=await db.execute(q.sql,q.params);
   const samples=[];
   for(let i=0;i<result.method.measured_executions;i++){const t=performance.now();[rows]=await db.execute(q.sql,q.params);samples.push(performance.now()-t)}
   const sorted=[...samples].sort((a,b)=>a-b),percent=p=>sorted[Math.ceil(sorted.length*p)-1];
   const [plan]=await db.execute('EXPLAIN FORMAT=JSON '+q.sql,q.params);
   result.benchmarks.push({...q,result_rows:rows.length,samples_ms:samples,median_ms:percent(.5),p95_ms:percent(.95),min_ms:sorted[0],max_ms:sorted.at(-1),explain:JSON.parse(plan[0].EXPLAIN)});
   console.log(`${q.id}: rows=${rows.length}, median=${percent(.5).toFixed(3)}ms, p95=${percent(.95).toFixed(3)}ms`);
  }
 }finally{db.release()}
 console.log('Business-table row counts restored:',result.row_counts_restored);
 if(result.tests.some(t=>!t.passed)||!result.row_counts_restored)process.exitCode=1;
}catch(e){result.error={code:e.code,message:e.message};console.error(e.code||e.name,e.message);process.exitCode=1}
finally{await writeFile(new URL('evaluation-results.json',output),JSON.stringify(result,null,2));await pool.end()}
