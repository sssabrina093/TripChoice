import {pool} from './db.js';
export const fail=(status,message)=>Object.assign(new Error(message),{status});
export async function transaction(fn){const db=await pool.getConnection();try{await db.beginTransaction();const result=await fn(db);await db.commit();return result}catch(e){await db.rollback();throw e}finally{db.release()}}
export async function accessTrip(db,req,lock=false,permission='read'){
 if(!/^[1-9]\d*$/.test(req.params.id))throw fail(400,'Invalid trip ID');
 const [[trip]]=await db.execute('SELECT * FROM trips WHERE id=?'+(lock?' FOR UPDATE':''),[req.params.id]);
 if(!trip)throw fail(404,'Trip not found');
 let role='owner';
 if(trip.user_id!==req.user.id){
  const [[member]]=await db.execute("SELECT role FROM trip_members WHERE trip_id=? AND user_id=? AND status='accepted'",[trip.id,req.user.id]);
  if(!member)throw fail(404,'Trip not found');role=member.role;
 }
 if(permission==='owner'&&role!=='owner'||permission==='edit'&&role==='viewer')throw fail(403,'You do not have permission for this action.');
 return {...trip,access_role:role};
}
export function requireAdmin(req,res,next){if(!req.user.isAdmin)return res.status(403).json({error:'Administrator access required'});next()}
