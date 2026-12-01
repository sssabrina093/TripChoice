import {Router} from 'express';
import {pool} from './db.js';
import {requireUser} from './auth.js';
import {requireAdmin,transaction,fail} from './access.js';
export const admin=Router();admin.use(requireUser,requireAdmin);
admin.get('/stats',async(req,res)=>{
 const [[stats]]=await pool.query('SELECT (SELECT COUNT(*) FROM users) AS users,(SELECT COUNT(*) FROM trips) AS trips,(SELECT COUNT(*) FROM places) AS places,(SELECT COUNT(*) FROM categories) AS categories,(SELECT COUNT(*) FROM place_reviews) AS reviews,(SELECT COUNT(*) FROM trip_members WHERE status=\'accepted\') AS memberships');res.json(stats);
});
function placeFields(b={}){
 if(typeof b.name!=='string'||!b.name.trim()||b.name.length>180||typeof b.district!=='string'||b.district.length>120||typeof b.description!=='string'||b.description.length>10000||!Number.isSafeInteger(b.destination_id)||b.destination_id<1||typeof b.latitude!=='number'||!Number.isFinite(b.latitude)||Math.abs(b.latitude)>90||typeof b.longitude!=='number'||!Number.isFinite(b.longitude)||Math.abs(b.longitude)>180||!Array.isArray(b.category_ids)||!b.category_ids.length||b.category_ids.length>20||b.category_ids.some(x=>!Number.isSafeInteger(x)||x<1))throw fail(400,'Check the place fields, coordinates and categories.');
 for(const key of ['image_url','image_source_url'])if(b[key] && (typeof b[key]!=='string'||b[key].length>2048||!/^https:\/\//.test(b[key])))throw fail(400,'Image links must use HTTPS.');
 return [b.destination_id,b.name.trim(),b.district.trim(),b.description.trim(),b.latitude,b.longitude,b.image_url||null,b.image_source_url||null];
}
async function writePlace(req,id){const values=placeFields(req.body);return transaction(async db=>{
 if(id){const [[used]]=await db.execute('SELECT COUNT(*) AS n FROM itinerary_items i JOIN trip_days d ON d.id=i.trip_day_id JOIN trips t ON t.id=d.trip_id WHERE i.place_id=? AND t.destination_id<>?',[id,req.body.destination_id]);if(used.n)throw fail(409,'This place belongs to existing itineraries. Keep its destination.');}
 if(id){const [[row]]=await db.execute('SELECT id FROM places WHERE id=? FOR UPDATE',[id]);if(!row)throw fail(404,'Place not found');await db.execute('UPDATE places SET destination_id=?,name=?,district=?,description=?,latitude=?,longitude=?,image_url=?,image_source_url=? WHERE id=?',[...values,id])}
 else{const [r]=await db.execute('INSERT INTO places(destination_id,name,district,description,latitude,longitude,image_url,image_source_url) VALUES(?,?,?,?,?,?,?,?)',values);id=r.insertId}
 await db.execute('DELETE FROM place_categories WHERE place_id=?',[id]);
 for(const c of new Set(req.body.category_ids))await db.execute('INSERT INTO place_categories(place_id,category_id) VALUES(?,?)',[id,c]);return {id};
})}
admin.post('/places',async(req,res)=>res.status(201).json(await writePlace(req)));
admin.put('/places/:id',async(req,res)=>res.json(await writePlace(req,req.params.id)));
admin.delete('/places/:id',async(req,res)=>{
 await transaction(async db=>{
  const [[place]]=await db.execute('SELECT id FROM places WHERE id=? FOR UPDATE',[req.params.id]);if(!place)throw fail(404,'Place not found');
  const [[use]]=await db.execute('SELECT (SELECT COUNT(*) FROM itinerary_items WHERE place_id=?) + (SELECT COUNT(*) FROM saved_places WHERE place_id=?) + (SELECT COUNT(*) FROM place_reviews WHERE place_id=?) AS n',[place.id,place.id,place.id]);
  if(use.n)throw fail(409,'This place is used by trips, saved places or reviews. Edit it instead.');
  await db.execute('DELETE FROM places WHERE id=?',[place.id]);
 });res.sendStatus(204);
});
function categoryName(req){const name=req.body?.name;if(typeof name!=='string'||!name.trim()||name.length>60)throw fail(400,'Category name must contain 1–60 characters');return name.trim()}
admin.post('/categories',async(req,res)=>{const [r]=await pool.execute('INSERT INTO categories(name) VALUES(?)',[categoryName(req)]);res.status(201).json({id:r.insertId})});
admin.put('/categories/:id',async(req,res)=>{const [r]=await pool.execute('UPDATE categories SET name=? WHERE id=?',[categoryName(req),req.params.id]);if(!r.affectedRows)throw fail(404,'Category not found');res.sendStatus(204)});
admin.delete('/categories/:id',async(req,res)=>{
 await transaction(async db=>{const [[c]]=await db.execute('SELECT id FROM categories WHERE id=? FOR UPDATE',[req.params.id]);if(!c)throw fail(404,'Category not found');const [[use]]=await db.execute('SELECT COUNT(*) AS n FROM place_categories WHERE category_id=?',[c.id]);if(use.n)throw fail(409,'Reassign places before deleting this category.');await db.execute('DELETE FROM categories WHERE id=?',[c.id])});res.sendStatus(204);
});
