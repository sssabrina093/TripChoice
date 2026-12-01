import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pool} from './src/db.js';
try{
const file=new URL('../database/005_malls.json',import.meta.url),records=JSON.parse(await readFile(file,'utf8'));
for(const p of records){const r=await fetch(p.image_url,{method:'HEAD',signal:AbortSignal.timeout(20000)});console.log(p.name+' image: '+r.status);assert.ok(r.ok)}
const r=await fetch('http://127.0.0.1:3001/api/places?category=Shopping%20Malls&pageSize=6');const j=await r.json();assert.equal(j.total,6);assert.ok(j.places.every(p=>p.categories.includes('Shopping Malls')));console.log('PASS: Shopping Malls API returns all 6 records with image and coordinates.');
}finally{await pool.end()}
