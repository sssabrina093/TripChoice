import {readFile} from 'node:fs/promises';
import {pool} from './src/db.js';
try {
 const sql=await readFile(new URL('../database/004_features.sql',import.meta.url),'utf8');
 for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await pool.query(statement);
 console.log('Feature tables ready; existing data preserved.');
 const email=process.argv[2];
 if(email){
  const [[user]]=await pool.execute('SELECT id FROM users WHERE email=?',[email]);
  if(!user)throw Error('Administrator account must already be registered.');
  await pool.execute('INSERT IGNORE INTO admin_users(user_id) VALUES(?)',[user.id]);
  console.log('Administrator role assigned to requested account.');
 }
}finally{await pool.end()}
