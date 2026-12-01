
import assert from 'node:assert/strict';
import {randomBytes,scrypt as scryptCallback,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {pool} from './src/db.js';

const scrypt=promisify(scryptCallback);
const password='TripDemo2026!';
const people=[
 ['emma.demo@example.test','Emma Chen (Demo)'],
 ['liam.demo@example.test','Liam Wong (Demo)'],
 ['sophia.demo@example.test','Sophia Lee (Demo)'],
 ['noah.demo@example.test','Noah Zhang (Demo)'],
 ['olivia.demo@example.test','Olivia Lin (Demo)'],
 ['ethan.demo@example.test','Ethan Liu (Demo)'],
];
const stop=(name,time,mode='Public transit',note='')=>({name,time,mode,note});
const trips=[
 {owner:0,name:'Hong Kong Harbour & City Weekend [Demo]',start:'2026-12-04',budget:3200,days:[
  [stop('Hong Kong Park','09:00','Walking','Start with a relaxed morning walk.'),stop('Pacific Place','12:00','Walking','Lunch break and browsing.'),stop('Man Mo temples in Hong Kong','15:00','Public transit','Leave time for the surrounding neighbourhood.')],
  [stop('Hong Kong Museum of Art','10:00','Public transit','Keep the morning flexible for the exhibitions.'),stop('K11 MUSEA','13:00','Walking','Lunch and a short shopping break.'),stop('Avenue of Stars','17:00','Walking','Finish with an evening waterfront walk.')],
  [stop('Victoria Peak','09:30','Public transit','Check conditions before setting out.'),stop('Tai Kwun','14:00','Public transit','Explore at an easy pace.'),stop('PMQ','16:00','Walking','Optional final stop before dinner.')]],expenses:[['Accommodation','Hotel - two nights',1500,1480],['Dining','Meals and coffee',650,610],['Transport','Local transport',250,220],['Tickets','Exhibitions and activities',300,280]]},
 {owner:0,name:'Lantau Island Escape [Demo]',start:'2027-01-16',budget:2400,days:[
  [stop('Ngong Ping 360','09:30'),stop('The Big Buddha (Hong Kong)','11:00','Walking'),stop('Po Lin Monastery','13:30','Walking')],
  [stop('Tai O','10:00','Public transit','Allow a flexible afternoon for exploring.')]],expenses:[['Accommodation','One-night stay',900,0],['Dining','Meals and snacks',450,0],['Transport','Island transfers',300,0],['Tickets','Activities allowance',500,0]]},
 {owner:1,name:'Kowloon Art & Culture [Demo]',start:'2026-11-21',budget:1800,days:[
  [stop('M+','10:00'),stop('Hong Kong Palace Museum','14:00','Walking'),stop('Kowloon Park','17:00')],
  [stop('Hong Kong Museum of Art','10:00'),stop('Hong Kong Space Museum','13:00','Walking'),stop('K11 MUSEA','16:00','Walking')]],expenses:[['Accommodation','Weekend accommodation',700,680],['Dining','Meals',400,425],['Transport','Local transport',150,135],['Tickets','Museum activities',450,420]]},
 {owner:1,name:'Family Discovery Days [Demo]',start:'2027-01-08',budget:5800,days:[
  [stop('Ocean Park Hong Kong','10:00','Public transit','Keep the whole day available.')],
  [stop('Hong Kong Disneyland','10:00','Public transit','A flexible day with regular rest breaks.')],
  [stop('Hong Kong Science Museum','10:00'),stop('Hong Kong Museum of History','14:00','Walking')]],expenses:[['Accommodation','Family accommodation',2200,0],['Dining','Family meals',1100,0],['Transport','Transfers',500,0],['Tickets','Activities allowance',1800,0]]},
 {owner:2,name:'Gardens & Quiet Corners [Demo]',start:'2026-12-12',budget:1600,days:[
  [stop('Chi Lin Nunnery','09:30'),stop('Nan Lian Garden','11:00','Walking'),stop('Kowloon Walled City Park','15:00')],
  [stop('Hong Kong Park','09:30'),stop('Hong Kong Zoological and Botanical Gardens','13:00','Walking')]],expenses:[['Accommodation','One-night stay',650,620],['Dining','Meals and tea',450,410],['Transport','Local transport',180,160],['Other','Flexible allowance',200,90]]},
 {owner:3,name:'Slow Island Weekend [Demo]',start:'2026-12-19',budget:2100,days:[
  [stop('Cheung Chau','10:00','Public transit','A flexible day for walking, lunch and rest.')],
  [stop('Lamma Island','10:00','Public transit','Keep the afternoon open before the return journey.')]],expenses:[['Accommodation','Weekend stay',900,0],['Dining','Island meals',650,0],['Transport','Transfers',250,0],['Other','Contingency',200,0]]},
 {owner:4,name:'Shopping & Waterfront Break [Demo]',start:'2026-12-05',budget:3500,days:[
  [stop('Harbour City','10:30'),stop('K11 MUSEA','14:00','Walking'),stop('Avenue of Stars','17:30','Walking')],
  [stop('Times Square','11:00'),stop('Pacific Place','15:00')]],expenses:[['Accommodation','Weekend hotel',1100,1080],['Dining','Meals and cafes',600,640],['Transport','Local transport',200,180],['Other','Shopping allowance',1400,1520]]},
 {owner:5,name:'New Territories Outdoors [Demo]',start:'2026-12-26',budget:1700,days:[
  [stop('Hong Kong Railway Museum','09:30'),stop('Tai Po Waterfront Park','12:00'),stop('Tai Mei Tuk','15:00')],
  [stop('Hong Kong Wetland Park','10:00','Public transit','Leave time for a slow visit and rest stops.')]],expenses:[['Accommodation','One-night stay',650,0],['Dining','Meals and snacks',400,0],['Transport','Local transport',250,0],['Other','Flexible allowance',300,0]]},
];
const comments={
 'Hong Kong Park':[
  'A lovely change of pace between city stops. I would keep a little extra time here for a relaxed walk.',
  'Worked well as the first stop of our weekend plan. Pairing it with a nearby lunch break made the day feel less rushed.',
  'One of my favourite quiet stops in the itinerary. I would happily include it in another short city visit.',
  'A pleasant place to slow down. Our schedule was too packed, so I would plan fewer stops on the same day next time.',
  'A good choice for an easy morning. I saved it to my favourites so I can include it in a future trip.',
  'Enjoyed the relaxed atmosphere. Comfortable shoes and a flexible schedule made the visit much more enjoyable.'
 ],
 'Hong Kong Museum of Art':[
  'A memorable part of our culture day. I would allow more time rather than trying to fit everything into a short stop.',
  'Easy to include in our waterfront itinerary. We kept the afternoon flexible and enjoyed the slower pace.',
  'A strong choice for an art-focused trip. This was one of the places I wanted to revisit after the weekend.',
  'Interesting overall, although I would choose fewer museums in one day to avoid feeling rushed.',
  'I liked using this as the main activity for the morning, followed by lunch and a walk.',
  'A satisfying addition to our plan. I would check the current exhibitions before deciding how long to stay.'
 ],
 'Avenue of Stars':[
  'A lovely way to finish our waterfront day. We left the final part of the afternoon open for a relaxed walk.',
  'A highlight of the weekend for me. I would leave room in the schedule for photographs and a dinner break.',
  'A good addition to a short Hong Kong itinerary, especially when combined with our other waterfront stops.',
  'Enjoyable, but our visit felt rushed. Next time I would spend less time shopping beforehand.',
  'I saved this place as the final stop of our first day. It gave the itinerary a relaxed finish.',
  'Worth keeping in the plan for a slower walk. I preferred having a flexible arrival time here.'
 ]
};
const generalComments=[
 name=>`${name} fitted nicely into our itinerary. I would allow enough time to enjoy it without rushing to the next stop.`,
 name=>`I saved ${name} for a future weekend plan. It makes a good main stop when the rest of the day stays flexible.`,
 name=>`${name} was one of the stops I most wanted to include. I would plan a meal break before continuing the day.`,
 name=>`An enjoyable addition to our plan. Next time I would spend longer at ${name} and include fewer stops that day.`,
 name=>`I liked having ${name} in the schedule. Leaving some spare time made the day feel much more relaxed.`,
 name=>`${name} worked well for our travel style. I would check the latest visitor information before the next trip.`
];

async function schemaFingerprint(db){
 const [tables]=await db.query('SHOW FULL TABLES');
 const names=tables.map(row=>Object.values(row)[0]).sort();
 const definitions=[];
 for(const name of names){assert.match(name,/^[a-zA-Z0-9_]+$/);const [[row]]=await db.query('SHOW CREATE TABLE `'+name+'`');definitions.push(String(Object.values(row)[1]).replace(/ AUTO_INCREMENT=\d+/g,''))}
 return {tables:names.length,hash:createHash('sha256').update(definitions.join('\n')).digest('hex')};
}

const db=await pool.getConnection();
try{
 await db.beginTransaction();
 const before=await schemaFingerprint(db);
 const [places]=await db.query('SELECT id,destination_id,name FROM places ORDER BY id');
 const byName=new Map(places.map(place=>[place.name,place]));
 const [modes]=await db.query('SELECT id,name FROM transport_modes');
 const [categories]=await db.query('SELECT id,name FROM expense_categories');
 const modeId=new Map(modes.map(row=>[row.name,row.id])),categoryId=new Map(categories.map(row=>[row.name,row.id]));
 const [[destination]]=await db.execute('SELECT id FROM destinations WHERE name=? AND country_code=?',['Hong Kong','HK']);
 assert.ok(destination,'Existing Hong Kong destination is required.');
 const localPlaces=places.filter(place=>place.destination_id===destination.id);
 const users=[],created={users:0,trips:0,days:0,stops:0,expenses:0,reviews:0,savedPlaces:0};
 for(const [email,name] of people){
  const [[existing]]=await db.execute('SELECT u.*,EXISTS(SELECT 1 FROM admin_users a WHERE a.user_id=u.id) AS isAdmin FROM users u WHERE u.email=?',[email]);
  if(existing){assert.equal(existing.display_name,name,'Demo address belongs to another account; refusing to modify it.');assert.equal(Number(existing.isAdmin),0,'Demo account must not be an administrator.');users.push(existing);continue}
  const salt=randomBytes(16).toString('hex'),hash=Buffer.from(await scrypt(password,salt,64)).toString('hex');
  const [result]=await db.execute('INSERT INTO users(email,display_name,password_hash) VALUES(?,?,?)',[email,name,`scrypt:${salt}:${hash}`]);
  users.push({id:result.insertId,email,display_name:name});created.users++;
 }
 for(const plan of trips){
  const owner=users[plan.owner];
  const [[exists]]=await db.execute('SELECT id FROM trips WHERE user_id=? AND name=?',[owner.id,plan.name]);
  if(exists)continue;
  const end=new Date(plan.start+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+plan.days.length-1);
  const [trip]=await db.execute('INSERT INTO trips(user_id,destination_id,name,start_date,end_date,budget) VALUES(?,?,?,?,?,?)',[owner.id,destination.id,plan.name,plan.start,end.toISOString().slice(0,10),plan.budget]);created.trips++;
  for(const [index,stops] of plan.days.entries()){
   const [day]=await db.execute('INSERT INTO trip_days(trip_id,day_number) VALUES(?,?)',[trip.insertId,index+1]);created.days++;
   for(const [position,item] of stops.entries()){
    const place=byName.get(item.name);assert.ok(place,`Missing existing place: ${item.name}`);assert.equal(place.destination_id,destination.id);assert.ok(modeId.has(item.mode));
    await db.execute('INSERT INTO itinerary_items(trip_day_id,place_id,position,arrival_time,transport_mode_id,note) VALUES(?,?,?,?,?,?)',[day.insertId,place.id,position+1,item.time,modeId.get(item.mode),item.note||null]);created.stops++;
   }
  }
  for(const [category,name,planned,actual] of plan.expenses){
   assert.ok(categoryId.has(category));await db.execute('INSERT INTO expenses(trip_id,category_id,name,planned_amount,actual_amount) VALUES(?,?,?,?,?)',[trip.insertId,categoryId.get(category),name,planned,actual]);created.expenses++;
  }
 }
 for(const [index,place] of localPlaces.entries()){
  const authors=comments[place.name]?users.map((_,i)=>i):[index%users.length,(index+2)%users.length];
  for(const author of authors){
   const [[exists]]=await db.execute('SELECT 1 FROM place_reviews WHERE place_id=? AND user_id=?',[place.id,users[author].id]);if(exists)continue;
   const text=comments[place.name]?.[author]||generalComments[author](place.name);
   const rating=[5,4,5,3,4,5][(index+author)%6];
   await db.execute('INSERT INTO place_reviews(place_id,user_id,rating,comment) VALUES(?,?,?,?)',[place.id,users[author].id,rating,text]);created.reviews++;
  }
 }
 for(const [index,user] of users.entries()){
  const favourites=trips.filter(plan=>plan.owner===index).flatMap(plan=>plan.days.flat().map(item=>byName.get(item.name).id));
  for(const id of [...new Set(favourites)].slice(0,4)){
   const [[exists]]=await db.execute('SELECT 1 FROM saved_places WHERE user_id=? AND place_id=?',[user.id,id]);if(exists)continue;
   await db.execute('INSERT INTO saved_places(user_id,place_id,note) VALUES(?,?,?)',[user.id,id,'Saved for my next Hong Kong itinerary.']);created.savedPlaces++;
  }
 }
 const after=await schemaFingerprint(db);assert.deepEqual(after,before,'Schema must remain unchanged.');
 const ids=users.map(user=>user.id),marks=ids.map(()=>'?').join(',');
 const [[totals]]=await db.execute(`SELECT (SELECT COUNT(*) FROM users WHERE id IN (${marks})) AS demoUsers,(SELECT COUNT(*) FROM trips WHERE user_id IN (${marks})) AS demoTrips,(SELECT COUNT(*) FROM place_reviews WHERE user_id IN (${marks})) AS demoReviews,(SELECT COUNT(*) FROM admin_users WHERE user_id IN (${marks})) AS demoAdmins`,[...ids,...ids,...ids,...ids]);
 assert.equal(totals.demoAdmins,0);
 await db.commit();
 console.log(JSON.stringify({created,totals,schemaUnchanged:true,accounts:people.map(([email,name])=>({email,name})),password},null,2));
}catch(error){await db.rollback();throw error}finally{db.release();await pool.end()}
