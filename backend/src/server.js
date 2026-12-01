import app from './app.js';
import {pool} from './db.js';
const server=app.listen(Number(process.env.PORT||3001),'127.0.0.1',()=>console.log('TripChoice API: http://127.0.0.1:'+Number(process.env.PORT||3001)));
async function shutdown(){server.close();await pool.end();}
process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
