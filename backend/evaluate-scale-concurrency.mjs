
import mysql from 'mysql2/promise';
import {pool as appPool} from './src/db.js';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {readLoad} from './scale-read-load.mjs';
const path=new URL('../output/evaluation/scale-results.json',import.meta.url);
const r=JSON.parse(await readFile(path,'utf8'));
assert.equal(r.status,'complete');assert.match(r.database,/^tripchoice_bench_20261201_[a-f0-9]{8}$/);assert.notEqual(r.database,process.env.DB_NAME);
const db=mysql.createPool({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:r.database,connectionLimit:5});
try{
 const [[check]]=await db.query('SELECT DATABASE() AS db');assert.equal(check.db,r.database);
 r.concurrency=await readLoad(db,r.stages.at(-1).benchmarks.find(b=>b.id==='S1'));
 r.method.concurrency='Closed-loop SQL read workload at largest scale; 3 trials of 3 seconds per client level, 25 warm-up queries per worker per trial; pool limit 5. Throughput is median trial QPS; latency quantiles pool all requests across trials.';
 r.concurrency_recorded_at=new Date().toISOString();await writeFile(path,JSON.stringify(r,null,2));
 console.log('Repeated load tests completed; all requests returned six rows without errors.');
}finally{await db.end();await appPool.end()}
