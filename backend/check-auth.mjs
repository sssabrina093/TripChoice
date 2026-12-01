import app from './src/app.js';
import {pool} from './src/db.js';
const server=app.listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port;
 try{
  for(const path of ['/api/auth/me','/api/trips']){
   const r=await fetch(url+path);if(r.status!==401)throw Error(path);console.log(path+': unauthorized requests rejected');
  }
  const r=await fetch(url+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'bad',password:'short'})});
  if(r.status!==400)throw Error('validation');
  console.log('Invalid registration rejected');
 }catch(e){console.error(e);process.exitCode=1}finally{server.close();await pool.end()}
});
