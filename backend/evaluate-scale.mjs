

import mysql from 'mysql2/promise';
import {pool as applicationPool} from './src/db.js';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {readLoad} from './scale-read-load.mjs';
const out=new URL('../output/evaluation/',import.meta.url);await mkdir(out,{recursive:true});
const schema=JSON.parse(await readFile(new URL('../docs/database/schema-metadata.json',import.meta.url),'utf8'));
const name='tripchoice_bench_20261201_'+randomUUID().replaceAll('-','').slice(0,8);
assert.match(name,/^tripchoice_bench_20261201_[a-f0-9]{8}$/);assert.notEqual(name,process.env.DB_NAME);
const credentials={host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD};
const bench=mysql.createPool({...credentials,database:name,connectionLimit:5,decimalNumbers:true,dateStrings:true});
const result={recorded_at:new Date().toISOString(),database:name,isolation:'New synthetic database; original application tables are read-only to this runner.',database_retained:true,method:{scales:[1000,10000,100000],warmup:10,measured:30,clients:1,connection_pool_limit:5,timing:'Node.js client-observed query round trips, including result transfer; excludes HTTP, browser and connection setup',quantiles:'nearest-rank',index_comparison:'Same category-count SQL with normal plan versus IGNORE INDEX (ix_category_places); no schema/index deletion',concurrency:'Closed-loop SQL read workload at largest scale; 300 requests per level, pool limit 5'},stages:[],concurrency:[]};
const originalTables=['users','destinations','places','categories','place_categories','trips','trip_days','itinerary_items','expenses','trip_members','place_reviews','saved_places','visited_destinations'];
async function originalCounts(){const r={};for(const t of originalTables){const [[v]]=await applicationPool.query(`SELECT COUNT(*) AS n FROM ${t}`);r[t]=v.n}return r}
const save=()=>writeFile(new URL('scale-results.json',out),JSON.stringify(result,null,2));
async function insert(table,columns,from,to,rowsFor){
 assert.match(table,/^[a-z_]+$/);
 let batch=[];
 for(let i=from;i<=to;i++){
  batch.push(...rowsFor(i));
  if(batch.length>=2000){await bench.query(`INSERT INTO ${table} (${columns}) VALUES ?`,[batch]);batch=[]}
 }
 if(batch.length)await bench.query(`INSERT INTO ${table} (${columns}) VALUES ?`,[batch]);
}
function stats(samples){const sorted=[...samples].sort((a,b)=>a-b);return {median_ms:sorted[Math.ceil(sorted.length*.5)-1],p95_ms:sorted[Math.ceil(sorted.length*.95)-1],min_ms:sorted[0],max_ms:sorted.at(-1),samples_ms:samples}}
async function timed(db,q,n){let rows;for(let i=0;i<10;i++)[rows]=await db.execute(q.sql,q.params);const times=[];for(let i=0;i<n;i++){const start=performance.now();[rows]=await db.execute(q.sql,q.params);times.push(performance.now()-start)}return {rows,metrics:stats(times)}}
const completed={places:0,users:0,trips:0};
try{
 result.original_counts_before=await originalCounts();
 const admin=await mysql.createConnection(credentials);
 try{await admin.query('CREATE DATABASE `'+name+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')}finally{await admin.end()}
 const [[identity]]=await bench.query('SELECT DATABASE() AS db,VERSION() AS version');assert.equal(identity.db,name);result.mysql=identity.version;
 const pending=schema.tables.filter(t=>t.type==='BASE TABLE');const done=new Set();
 while(pending.length){const idx=pending.findIndex(t=>t.keys.every(k=>!k.parentTable||done.has(k.parentTable)));assert.ok(idx>=0,'Cannot resolve schema dependency order');const t=pending.splice(idx,1)[0];assert.ok(!t.sql.includes('`'+process.env.DB_NAME+'`.'));await bench.query(t.sql.replace(/ AUTO_INCREMENT=\d+/g,''));done.add(t.name)}
 const view=schema.tables.find(t=>t.name==='trip_budget_summary').sql.replaceAll('`'+schema.server.name+'`.','`'+name+'`.');
 assert.ok(!view.includes('`'+schema.server.name+'`.'));await bench.query(view);
 await bench.query("INSERT INTO destinations(id,name,country_code) VALUES(1,'Synthetic Destination','ZZ')");
 await insert('categories','id,name',1,10,i=>[[i,['Museums','Parks','Heritage','Beaches','Islands','Markets','Nature','Shopping','Theme parks','Landmarks'][i-1]]]);
 await insert('expense_categories','id,name',1,5,i=>[[i,['Dining','Transport','Accommodation','Tickets','Other'][i-1]]]);
 await bench.query("INSERT INTO transport_modes(id,name) VALUES(1,'Walking')");
 console.log('Created isolated database:',name);
 for(const scale of result.method.scales){
  const start=performance.now(),users=scale/100,trips=scale/20;
  await insert('users','id,email,display_name,password_hash',completed.users+1,users,i=>[[i,`synthetic-${i}@example.invalid`,`Synthetic user ${i}`,'not-a-login-password-hash']]);
  await insert('places','id,destination_id,name,district,description,latitude,longitude',completed.places+1,scale,i=>[[i,1,`${i%1000===0?'Observatory':'Place'} ${String(i).padStart(6,'0')}`,'District '+(i%5),'Synthetic benchmark record',22+(i%1000)/10000,114+(i%1000)/10000]]);
  await insert('place_categories','place_id,category_id',completed.places+1,scale,i=>[[i,i%10+1],[i,(i+3)%10+1]]);
  await insert('place_reviews','place_id,user_id,rating,comment',completed.places+1,scale,i=>Array.from({length:10},(_,j)=>[i,(i*10+j)%users+1,j%5+1,'Synthetic review']));
  await insert('trips','id,user_id,destination_id,name,start_date,end_date,budget',completed.trips+1,trips,i=>[[i,i%users+1,1,'Synthetic trip '+i,'2026-12-01','2026-12-03',10000]]);
  await insert('trip_days','id,trip_id,day_number',completed.trips+1,trips,i=>[1,2,3].map(day=>[(i-1)*3+day,i,day]));
  await insert('itinerary_items','trip_day_id,place_id,position,arrival_time,transport_mode_id',completed.trips+1,trips,i=>Array.from({length:15},(_,j)=>[(i-1)*3+Math.floor(j/5)+1,((i*15+j)%scale)+1,j%5+1,'10:00:00',1]));
  await insert('expenses','trip_id,category_id,name,planned_amount,actual_amount',completed.trips+1,trips,i=>Array.from({length:50},(_,j)=>[i,j%5+1,'Synthetic expense '+j,110,90]));
  Object.assign(completed,{places:scale,users,trips});
  const actual={};for(const t of ['users','places','place_categories','place_reviews','trips','trip_days','itinerary_items','expenses']){const [[c]]=await bench.query('SELECT COUNT(*) AS n FROM '+t);actual[t]=c.n}
  assert.equal(actual.places,scale);assert.equal(actual.place_categories,scale*2);assert.equal(actual.place_reviews,scale*10);assert.equal(actual.expenses,trips*50);
  for(const t of ['places','place_categories','place_reviews','trips','trip_days','itinerary_items','expenses'])await bench.query('ANALYZE TABLE '+t);
  const stage={places:scale,rows:actual,generation_ms:performance.now()-start,benchmarks:[]};
  const queries=[
   {id:'S1',name:'Category filter, first six attractions',sql:"SELECT p.id,p.name,p.district FROM places p WHERE EXISTS(SELECT 1 FROM place_categories pc JOIN categories c ON c.id=pc.category_id WHERE pc.place_id=p.id AND c.name=?) ORDER BY p.id LIMIT 6 OFFSET 0",params:['Museums']},
   {id:'S2',name:'Substring search count',sql:"SELECT COUNT(*) AS n FROM places WHERE name LIKE ? OR district LIKE ?",params:['%Observatory%','%Observatory%']},
   {id:'S3',name:'Attraction counts by category',sql:'SELECT c.id,c.name,COUNT(pc.place_id) AS place_count FROM categories c LEFT JOIN place_categories pc ON pc.category_id=c.id GROUP BY c.id,c.name ORDER BY c.id',params:[]},
   {id:'S4',name:'Rating summary for the entire catalogue',sql:'SELECT p.id,p.name,COUNT(r.user_id) AS review_count,ROUND(AVG(r.rating),1) AS average_rating FROM places p LEFT JOIN place_reviews r ON r.place_id=p.id GROUP BY p.id,p.name',params:[]},
   {id:'S5',name:'One trip expense totals by category',sql:"SELECT e.category_id,COALESCE(c.name,'Uncategorized') AS category,SUM(e.planned_amount) AS planned,SUM(e.actual_amount) AS actual FROM expenses e LEFT JOIN expense_categories c ON c.id=e.category_id WHERE e.trip_id=? GROUP BY e.category_id,c.name",params:[trips]}
  ];
  const db=await bench.getConnection();
  try{
   for(const q of queries){
    const {rows,metrics}=await timed(db,q,result.method.measured);
    if(q.id==='S1')assert.equal(rows.length,6);
    if(q.id==='S2')assert.equal(rows[0].n,scale/1000);
    if(q.id==='S3'){assert.equal(rows.length,10);assert.ok(rows.every(x=>x.place_count===scale/5))}
    if(q.id==='S4'){assert.equal(rows.length,scale);assert.ok(rows.every(x=>x.review_count===10&&x.average_rating===3))}
    if(q.id==='S5'){assert.equal(rows.length,5);assert.ok(rows.every(x=>x.actual===900&&x.planned===1100))}
    const [plan]=await db.execute('EXPLAIN FORMAT=JSON '+q.sql,q.params);
    stage.benchmarks.push({...q,...metrics,result_rows:rows.length,correctness:'passed',explain:JSON.parse(plan[0].EXPLAIN)});
    console.log(`${scale} ${q.id}: median=${metrics.median_ms.toFixed(3)}ms p95=${metrics.p95_ms.toFixed(3)}ms rows=${rows.length}`);
   }
   stage.index_comparison=[];
   for(const [variant,hint] of [['normal',''],['ignore_category_index','IGNORE INDEX (ix_category_places)']]){
    const q={sql:`SELECT COUNT(*) AS n FROM place_categories ${hint} WHERE category_id=?`,params:[1]};
    const {rows,metrics}=await timed(db,q,100);assert.equal(rows[0].n,scale/5);
    const [plan]=await db.execute('EXPLAIN FORMAT=JSON '+q.sql,q.params);
    stage.index_comparison.push({variant,...q,...metrics,count:rows[0].n,explain:JSON.parse(plan[0].EXPLAIN)});
   }
   const [[budget]]=await db.execute('SELECT * FROM trip_budget_summary WHERE trip_id=?',[trips]);
   assert.equal(budget.planned_total,5500);assert.equal(budget.actual_total,4500);assert.equal(budget.remaining,5500);
   stage.budget_view_correctness='passed';
  }finally{db.release()}
  const [[storage]]=await bench.execute('SELECT SUM(DATA_LENGTH+INDEX_LENGTH) AS bytes FROM information_schema.TABLES WHERE TABLE_SCHEMA=?',[name]);stage.storage_mib=Number(storage.bytes)/1024**2;
  result.stages.push(stage);await save();console.log('Stage complete:',scale,'places; reviews:',actual.place_reviews,'expenses:',actual.expenses);
 }
 const q=result.stages.at(-1).benchmarks.find(q=>q.id==='S1');
 result.concurrency=await readLoad(bench,q);
 result.method.concurrency='Closed-loop SQL reads at largest scale; 3 trials of 3 seconds per client level, 25 warm-up queries per worker; pool limit 5. Throughput is median trial QPS; latency quantiles pool all requests across trials.';
 result.original_counts_after=await originalCounts();result.original_row_counts_unchanged=JSON.stringify(result.original_counts_before)===JSON.stringify(result.original_counts_after);
 assert.ok(result.original_row_counts_unchanged);result.status='complete';console.log('Completed. Original application-table counts unchanged. Benchmark DB retained:',name);
}catch(e){result.status='failed';result.error={code:e.code||e.name,message:e.message};console.error(result.error);process.exitCode=1}
finally{await save();await bench.end();await applicationPool.end()}
