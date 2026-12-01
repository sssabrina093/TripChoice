import {Router} from 'express';
import {pool} from './db.js';
import {requireUser} from './auth.js';
import {accessTrip,transaction,fail} from './access.js';
export const collaboration=Router();
collaboration.use(requireUser);
collaboration.get('/invitations',async(req,res)=>{
 const [invitations]=await pool.execute("SELECT m.trip_id,m.role,t.name,u.display_name AS owner FROM trip_members m JOIN trips t ON t.id=m.trip_id JOIN users u ON u.id=t.user_id WHERE m.user_id=? AND m.status='invited' ORDER BY m.created_at DESC",[req.user.id]);res.json({invitations});
});
collaboration.post('/:id/invitation',async(req,res)=>{
 if(!['accept','decline'].includes(req.body?.action))throw fail(400,'Choose accept or decline');
 await transaction(async db=>{
  const [[trip]]=await db.execute('SELECT id FROM trips WHERE id=? FOR UPDATE',[req.params.id]);if(!trip)throw fail(404,'Invitation not found');
  const [[member]]=await db.execute("SELECT user_id FROM trip_members WHERE trip_id=? AND user_id=? AND status='invited'",[trip.id,req.user.id]);if(!member)throw fail(404,'Invitation not found');
  if(req.body.action==='accept')await db.execute("UPDATE trip_members SET status='accepted' WHERE trip_id=? AND user_id=?",[trip.id,req.user.id]);
  else await db.execute('DELETE FROM trip_members WHERE trip_id=? AND user_id=?',[trip.id,req.user.id]);
 });res.sendStatus(204);
});
collaboration.get('/:id/members',async(req,res)=>{
 res.json(await transaction(async db=>{
  const trip=await accessTrip(db,req,false,'owner');
  const [members]=await db.execute('SELECT m.user_id,m.role,m.status,u.email,u.display_name AS name FROM trip_members m JOIN users u ON u.id=m.user_id WHERE m.trip_id=? ORDER BY m.created_at',[trip.id]);return {members};
 }));
});
collaboration.post('/:id/members',async(req,res)=>{
 const {email,role}=req.body||{};
 if(typeof email!=='string'||email.length>254||!['viewer','editor'].includes(role))throw fail(400,'Provide an email and a valid role');
 await transaction(async db=>{
  const trip=await accessTrip(db,req,true,'owner');
  const [[user]]=await db.execute('SELECT id FROM users WHERE email=?',[email.trim().toLowerCase()]);
  if(!user)throw fail(404,'Ask this person to register first.');if(user.id===trip.user_id)throw fail(400,'You already own this trip.');
  await db.execute('INSERT INTO trip_members(trip_id,user_id,role) VALUES(?,?,?)',[trip.id,user.id,role]);
 });res.status(201).json({message:'Invitation sent'});
});
collaboration.put('/:id/members/:userId',async(req,res)=>{
 if(!['viewer','editor'].includes(req.body?.role))throw fail(400,'Invalid role');
 await transaction(async db=>{const trip=await accessTrip(db,req,true,'owner');const [r]=await db.execute('UPDATE trip_members SET role=? WHERE trip_id=? AND user_id=?',[req.body.role,trip.id,req.params.userId]);if(!r.affectedRows)throw fail(404,'Member not found')});res.sendStatus(204);
});
collaboration.delete('/:id/members/:userId',async(req,res)=>{
 await transaction(async db=>{const trip=await accessTrip(db,req,true,'owner');const [r]=await db.execute('DELETE FROM trip_members WHERE trip_id=? AND user_id=?',[trip.id,req.params.userId]);if(!r.affectedRows)throw fail(404,'Member not found')});res.sendStatus(204);
});
