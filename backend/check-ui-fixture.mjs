import {randomUUID} from 'node:crypto';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import {pool} from './src/db.js';
const file=new URL('../tmp/features-ui.json',import.meta.url);
try{
 if(process.argv[2]==='cleanup'){
  const {emails}=JSON.parse(await readFile(file,'utf8'));
  for(const email of emails){if(!email.startsWith('features-ui-')||!email.endsWith('@example.com'))throw Error('Unexpected fixture');await pool.execute('DELETE FROM users WHERE email=?',[email])}
  await unlink(file);console.log('Temporary UI accounts removed.');
 }else{
  const id=randomUUID().slice(0,8),emails=[`features-ui-${id}@example.com`,`features-ui-viewer-${id}@example.com`],password='Ui-test-only-123!';
  const users=[];
  for(const email of emails){const r=await fetch('http://127.0.0.1:3001/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,displayName:email.includes('viewer')?'Test companion':'Feature UI tester'})});if(r.status!==201)throw Error('UI fixture registration failed');users.push(await r.json())}
  await writeFile(file,JSON.stringify({emails}));
  await pool.execute('INSERT INTO admin_users(user_id) VALUES(?)',[users[0].user.id]);
  const r=await fetch('http://127.0.0.1:3001/api/trips',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+users[0].token},body:JSON.stringify({name:'Feature verification trip',destination_id:1,start_date:'2026-12-01',end_date:'2026-12-02'})});if(r.status!==201)throw Error('Fixture trip failed');
  console.log(JSON.stringify({emails,password}));
 }
}finally{await pool.end()}
