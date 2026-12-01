import {Router} from 'express';
import {pool} from './db.js';
import {requireUser} from './auth.js';
export const visited=Router();
visited.use(requireUser);
visited.get('/',async(req,res)=>{
 const [destinations]=await pool.execute('SELECT d.id,d.name,d.country_code,v.visited_on FROM visited_destinations v JOIN destinations d ON d.id=v.destination_id WHERE v.user_id=? ORDER BY d.name',[req.user.id]);
 res.json({destinations});
});
visited.post('/',async(req,res)=>{
 const {name,countryCode}=req.body||{};
 if(typeof name!=='string'||!name.trim()||name.length>120||typeof countryCode!=='string'||! /^[A-Z]{2}$/.test(countryCode))return res.status(400).json({error:'A place name and two-letter country code are required.'});
 const db=await pool.getConnection();
 try{
  await db.beginTransaction();
  await db.execute('INSERT INTO destinations(name,country_code) VALUES(?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',[name.trim(),countryCode]);
  const [[destination]]=await db.execute('SELECT id,name,country_code FROM destinations WHERE name=? AND country_code=?',[name.trim(),countryCode]);
  await db.execute('INSERT INTO visited_destinations(user_id,destination_id) VALUES(?,?) ON DUPLICATE KEY UPDATE destination_id=VALUES(destination_id)',[req.user.id,destination.id]);
  await db.commit();res.status(201).json({destination});
 }catch(e){await db.rollback();throw e}finally{db.release()}
});
visited.delete('/:id',async(req,res)=>{
 if(!/^[1-9]\d*$/.test(req.params.id))return res.status(400).json({error:'Invalid destination'});
 await pool.execute('DELETE FROM visited_destinations WHERE user_id=? AND destination_id=?',[req.user.id,req.params.id]);res.sendStatus(204);
});
