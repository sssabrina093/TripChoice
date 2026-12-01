import {Router} from 'express';
import {pool} from './db.js';
import {fail,transaction} from './access.js';
import {requireUser} from './auth.js';
export const catalog=Router();
catalog.get('/',async(req,res)=>{
 const q=String(req.query.q||'').trim().slice(0,100),category=String(req.query.category||'').slice(0,60),district=String(req.query.district||'').slice(0,120);
 const page=Number(req.query.page||1),pageSize=Number(req.query.pageSize||100);
 if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100)throw fail(400,'Invalid pagination');
 const where=`WHERE (?='' OR p.name LIKE ? OR p.district LIKE ?) AND (?='' OR p.district=?) AND (?='' OR EXISTS(SELECT 1 FROM place_categories pc JOIN categories c ON c.id=pc.category_id WHERE pc.place_id=p.id AND c.name=?))`;
 const params=[q,'%'+q+'%','%'+q+'%',district,district,category,category];
 res.json(await transaction(async db=>{
  const [[{total}]]=await db.execute('SELECT COUNT(*) AS total FROM places p '+where,params);
  const [places]=await db.execute(`SELECT p.*,d.name AS destination,
   (SELECT GROUP_CONCAT(c.name ORDER BY c.name SEPARATOR ', ') FROM place_categories pc JOIN categories c ON c.id=pc.category_id WHERE pc.place_id=p.id) AS categories,
   (SELECT ROUND(AVG(r.rating),1) FROM place_reviews r WHERE r.place_id=p.id) AS rating,
   (SELECT COUNT(*) FROM place_reviews r WHERE r.place_id=p.id) AS review_count
   FROM places p JOIN destinations d ON d.id=p.destination_id ${where} ORDER BY p.id LIMIT ${pageSize} OFFSET ${(page-1)*pageSize}`,params);
  const [districts]=await db.query("SELECT DISTINCT district FROM places WHERE district IS NOT NULL AND district<>'' ORDER BY district");
  return {places,total,page,pageSize,pages:Math.ceil(total/pageSize),districts:districts.map(d=>d.district)};
 }));
});
catalog.get('/:id/reviews',async(req,res)=>{
 const page=Number(req.query.page||1);if(!Number.isSafeInteger(page)||page<1||page>100000)throw fail(400,'Invalid page');
 const [[place]]=await pool.execute('SELECT id FROM places WHERE id=?',[req.params.id]);if(!place)throw fail(404,'Place not found');
 res.json(await transaction(async db=>{
  const [[summary]]=await db.execute('SELECT COUNT(*) AS count,ROUND(AVG(rating),1) AS average FROM place_reviews WHERE place_id=?',[place.id]);
  const [reviews]=await db.execute(`SELECT r.user_id,r.rating,r.comment,r.updated_at,u.display_name AS name FROM place_reviews r JOIN users u ON u.id=r.user_id WHERE r.place_id=? ORDER BY r.updated_at DESC,r.user_id LIMIT 5 OFFSET ${(page-1)*5}`,[place.id]);return {summary,reviews,page,pages:Math.ceil(summary.count/5)};
 }));
});
catalog.get('/:id/review',requireUser,async(req,res)=>{const [[review]]=await pool.execute('SELECT rating,comment FROM place_reviews WHERE place_id=? AND user_id=?',[req.params.id,req.user.id]);res.json({review:review||null})});
catalog.put('/:id/review',requireUser,async(req,res)=>{
 const {rating,comment=''}=req.body||{};
 if(!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length>2000)throw fail(400,'Choose 1–5 stars and a comment of up to 2000 characters.');
 await pool.execute('INSERT INTO place_reviews(place_id,user_id,rating,comment) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE rating=VALUES(rating),comment=VALUES(comment),updated_at=CURRENT_TIMESTAMP',[req.params.id,req.user.id,rating,comment.trim()]);res.sendStatus(204);
});
catalog.delete('/:id/review',requireUser,async(req,res)=>{await pool.execute('DELETE FROM place_reviews WHERE place_id=? AND user_id=?',[req.params.id,req.user.id]);res.sendStatus(204)});
