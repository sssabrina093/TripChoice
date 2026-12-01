import {Router} from 'express';
import {pool} from './db.js';
import {requireUser} from './auth.js';
export const trips=Router();
trips.use(requireUser);
import {accessTrip as owned,transaction,fail} from './access.js';
function fields(b={}){
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(typeof b.name!=='string'||!b.name.trim()||b.name.length>120||!date(b.start_date)||!date(b.end_date)||!Number.isSafeInteger(b.destination_id)||b.destination_id<1)throw fail(400,'Invalid trip fields');
 const days=(Date.parse(b.end_date)-Date.parse(b.start_date))/86400000+1;
 if(days<1||days>30)throw fail(400,'Trip must last 1–30 days');
 return days;
}
trips.get('/',async(req,res)=>{const [rows]=await pool.execute("SELECT t.*,CASE WHEN t.user_id=? THEN 'owner' ELSE m.role END AS access_role FROM trips t LEFT JOIN trip_members m ON m.trip_id=t.id AND m.user_id=? AND m.status='accepted' WHERE t.user_id=? OR m.user_id=? ORDER BY t.start_date DESC",[req.user.id,req.user.id,req.user.id,req.user.id]);res.json({trips:rows})});
trips.post('/',async(req,res)=>{
 const count=fields(req.body),b=req.body;
 const id=await transaction(async db=>{
  const [r]=await db.execute('INSERT INTO trips(user_id,destination_id,name,start_date,end_date) VALUES(?,?,?,?,?)',[req.user.id,b.destination_id,b.name.trim(),b.start_date,b.end_date]);
  for(let i=1;i<=count;i++)await db.execute('INSERT INTO trip_days(trip_id,day_number) VALUES(?,?)',[r.insertId,i]);
  return r.insertId;
 });res.status(201).json({id,version:1});
});
trips.get('/:id',async(req,res)=>{
 const result=await transaction(async db=>{
 const trip=await owned(db,req),[days]=await db.execute('SELECT * FROM trip_days WHERE trip_id=? ORDER BY day_number',[trip.id]);
 const [items]=await db.execute('SELECT i.* FROM itinerary_items i JOIN trip_days d ON d.id=i.trip_day_id WHERE d.trip_id=? ORDER BY d.day_number,i.position',[trip.id]);
 return {trip,days:days.map(d=>({...d,items:items.filter(i=>i.trip_day_id===d.id)}))};
 });res.json(result);
});
trips.put('/:id',async(req,res)=>{
 const count=fields(req.body),b=req.body;
 if(!Number.isSafeInteger(b.version)||b.version<1)throw fail(400,'Version required');
 const version=await transaction(async db=>{
  const trip=await owned(db,req,true,'edit');
  if(trip.version!==b.version)throw fail(409,'Trip changed. Reload before editing.');
  const [[incompatible]]=await db.execute('SELECT COUNT(*) AS n FROM itinerary_items i JOIN trip_days d ON d.id=i.trip_day_id JOIN places p ON p.id=i.place_id WHERE d.trip_id=? AND p.destination_id<>?',[trip.id,b.destination_id]);
  if(incompatible.n)throw fail(409,'Remove places from the previous destination before changing destination.');
  const [occupied]=await db.execute('SELECT i.id FROM itinerary_items i JOIN trip_days d ON d.id=i.trip_day_id WHERE d.trip_id=? AND d.day_number>? LIMIT 1',[trip.id,count]);
  if(occupied.length)throw fail(409,'Remove stops from discarded days first');
  await db.execute('DELETE FROM trip_days WHERE trip_id=? AND day_number>?',[trip.id,count]);
  const [existing]=await db.execute('SELECT day_number FROM trip_days WHERE trip_id=?',[trip.id]);const have=new Set(existing.map(x=>x.day_number));
  for(let i=1;i<=count;i++)if(!have.has(i))await db.execute('INSERT INTO trip_days(trip_id,day_number) VALUES(?,?)',[trip.id,i]);
  await db.execute('UPDATE trips SET name=?,destination_id=?,start_date=?,end_date=?,version=version+1 WHERE id=?',[b.name.trim(),b.destination_id,b.start_date,b.end_date,trip.id]);
  return trip.version+1;
 });res.json({version});
});
trips.delete('/:id',async(req,res)=>{
 if(!Number.isSafeInteger(req.body?.version))throw fail(400,'Version required');
 await transaction(async db=>{const trip=await owned(db,req,true,'owner');if(trip.version!==req.body.version)throw fail(409,'Trip changed. Reload before deleting.');await db.execute('DELETE FROM trips WHERE id=?',[trip.id])});
 res.sendStatus(204);
});
async function mutate(req,fn){
 return transaction(async db=>{
  const trip=await owned(db,req,true,'edit');
  if(!Number.isSafeInteger(req.body?.version))throw fail(400,'Version required');
  if(trip.version!==req.body.version)throw fail(409,'Trip changed. Reload before editing.');
  const result=await fn(db,trip);
  await db.execute('UPDATE trips SET version=version+1 WHERE id=?',[trip.id]);
  return {...result,version:trip.version+1};
 });
}
const money=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=9999999999.99&&Math.abs(v*100-Math.round(v*100))<0.0001;
trips.put('/:id/days/:day/items',async(req,res)=>{
 const items=req.body?.items;
 if(!Array.isArray(items)||items.length>100||!/^\d+$/.test(req.params.day))throw fail(400,'Invalid day or items');
 const ids=new Set();
 for(const i of items){
  if(!Number.isSafeInteger(i.place_id)||i.place_id<1||ids.has(i.place_id)|| (i.arrival_time!=null&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.arrival_time))||(i.transport_mode_id!=null&&(!Number.isSafeInteger(i.transport_mode_id)||i.transport_mode_id<1||i.transport_mode_id>65535))||(i.note!=null&&(typeof i.note!=='string'||i.note.length>2000)))throw fail(400,'Invalid or duplicate stop');
  ids.add(i.place_id);
 }
 res.json(await mutate(req,async(db,trip)=>{
  const [[day]]=await db.execute('SELECT id FROM trip_days WHERE trip_id=? AND day_number=?',[trip.id,req.params.day]);
  if(!day)throw fail(404,'Day not found');


  await db.execute('DELETE FROM itinerary_items WHERE trip_day_id=?',[day.id]);
  for(const [index,i] of items.entries()){
   const [[place]]=await db.execute('SELECT destination_id FROM places WHERE id=?',[i.place_id]);
   if(!place||place.destination_id!==trip.destination_id)throw fail(400,'Place must belong to the trip destination');
   await db.execute('INSERT INTO itinerary_items(trip_day_id,place_id,position,arrival_time,transport_mode_id,note) VALUES(?,?,?,?,?,?)',[day.id,i.place_id,index+1,i.arrival_time||null,i.transport_mode_id||null,i.note||null]);
  }
  return {count:items.length};
 }));
});
trips.get('/:id/budget',async(req,res)=>{
 res.json(await transaction(async db=>{
  const trip=await owned(db,req);
  const [[summary]]=await db.execute('SELECT * FROM trip_budget_summary WHERE trip_id=?',[trip.id]);
  const [expenses]=await db.execute('SELECT * FROM expenses WHERE trip_id=? ORDER BY id',[trip.id]);
  const [categories]=await db.execute("SELECT e.category_id,COALESCE(c.name,'Uncategorized') AS name,COUNT(*) AS count,SUM(e.planned_amount) AS planned,SUM(e.actual_amount) AS actual FROM expenses e LEFT JOIN expense_categories c ON c.id=e.category_id WHERE e.trip_id=? GROUP BY e.category_id,c.name ORDER BY actual DESC,name",[trip.id]);
  return {summary,expenses,categories,version:trip.version};
 }));
});
trips.put('/:id/budget',async(req,res)=>{
 const b=req.body;
 if(!money(b?.budget)||!Array.isArray(b.expenses)||b.expenses.length>200)throw fail(400,'Invalid budget');
 for(const e of b.expenses)if(typeof e.name!=='string'||!e.name.trim()||e.name.length>120||!money(e.planned_amount)||!money(e.actual_amount)||(e.category_id!=null&&(!Number.isSafeInteger(e.category_id)||e.category_id<1||e.category_id>65535)))throw fail(400,'Invalid expense');
 res.json(await mutate(req,async(db,trip)=>{
  await db.execute('UPDATE trips SET budget=? WHERE id=?',[b.budget,trip.id]);
  await db.execute('DELETE FROM expenses WHERE trip_id=?',[trip.id]);
  for(const e of b.expenses)await db.execute('INSERT INTO expenses(trip_id,category_id,name,planned_amount,actual_amount) VALUES(?,?,?,?,?)',[trip.id,e.category_id||null,e.name.trim(),e.planned_amount,e.actual_amount]);
  return {count:b.expenses.length};
 }));
});
