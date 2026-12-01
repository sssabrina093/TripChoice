import {Router} from 'express';
import {pool} from './db.js';
import {requireUser} from './auth.js';
export const saved=Router();
saved.use(requireUser);
saved.get('/',async(req,res)=>{
 const [places]=await pool.execute('SELECT s.place_id,s.note,s.created_at,p.name FROM saved_places s JOIN places p ON p.id=s.place_id WHERE s.user_id=? ORDER BY s.created_at DESC',[req.user.id]);
 res.json({places});
});
saved.put('/:placeId',async(req,res)=>{
 const note=req.body?.note??'';
 if(!/^[1-9]\d*$/.test(req.params.placeId)||typeof note!=='string'||note.length>2000)return res.status(400).json({error:'Invalid place or note'});
 await pool.execute('INSERT INTO saved_places(user_id,place_id,note) VALUES(?,?,?) ON DUPLICATE KEY UPDATE note=?',[req.user.id,req.params.placeId,note,note]);
 res.sendStatus(204);
});
saved.delete('/:placeId',async(req,res)=>{
 if(!/^[1-9]\d*$/.test(req.params.placeId))return res.status(400).json({error:'Invalid place'});
 await pool.execute('DELETE FROM saved_places WHERE user_id=? AND place_id=?',[req.user.id,req.params.placeId]);
 res.sendStatus(204);
});
