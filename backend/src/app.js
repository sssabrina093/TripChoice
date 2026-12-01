import {catalog} from './catalog.js';
import {assistant} from './assistant.js';
import {admin} from './admin.js';
import {collaboration} from './collaboration.js';
import {saved} from './saved.js';
import {visited} from './visited.js';
import {trips} from './trips.js';
import express from 'express';
import {pool} from './db.js';
import {auth,requireUser} from './auth.js';
const app=express();
app.use(express.json({limit:'32kb'}));
app.use('/api/auth',auth);
app.use('/api/assistant',assistant);
app.disable('x-powered-by');
app.get('/api/health',async(req,res,next)=>{
 try{await pool.query('SELECT 1');res.json({status:'ok',database:'connected'});}catch(e){next(e)}
});
app.use('/api/places',catalog);
app.use('/api/admin',admin);
app.use('/api/collaboration',collaboration);
app.get('/api/categories',async(req,res,next)=>{
 try{const [rows]=await pool.query('SELECT id,name FROM categories ORDER BY name');res.json({categories:rows})}catch(e){next(e)}
});
app.use('/api/trips',trips);
app.use('/api/saved',saved);
app.use('/api/visited',visited);
app.get('/api/options',async(req,res)=>{const [transportModes]=await pool.query('SELECT * FROM transport_modes');const [expenseCategories]=await pool.query('SELECT * FROM expense_categories');const [destinations]=await pool.query('SELECT * FROM destinations');res.json({transportModes,expenseCategories,destinations})});
app.use((err,req,res,next)=>{
 console.error('Database request failed:',err.code||err.name);
 const status=err.status|| (err.code==='ER_DUP_ENTRY'?409:err.type==='entity.parse.failed'?400:err.code==='ER_NO_REFERENCED_ROW_2'?400:500);
 res.status(status).json({error:err.status?err.message:status===409?'Record already exists':status===400?'Invalid request':'Request failed'});
});

export default app;
