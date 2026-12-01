import {deepseekReply} from './src/assistant.js';
import {pool} from './src/db.js';
try {
 if(!process.env.DEEPSEEK_API_KEY?.trim()) {console.log('DEEPSEEK_KEY_MISSING');process.exitCode=1}
 else {
  const answer=await deepseekReply({messages:[{role:'user',content:'Connection test. Reply with only: Connected.'}],context:'',catalogue:[],apiKey:process.env.DEEPSEEK_API_KEY.trim(),model:process.env.DEEPSEEK_MODEL?.trim()||'deepseek-flash',signal:new AbortController().signal});
  console.log(JSON.stringify({connected:true,reply:answer.reply}));
 }
} catch(e) {console.log(JSON.stringify({connected:false,status:e.statusCode||null,name:e.name}));process.exitCode=1}
finally {await pool.end()}
