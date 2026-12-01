import {writeFile,readFile} from 'node:fs/promises';
import {pool} from './src/db.js';

const entries=[
 ['Victoria_Peak','Central and Western','Attractions','Look across the harbour and skyline from Hong Kong Island’s famous hill.'],
 ['Chi_Lin_Nunnery','Wong Tai Sin','Attractions','Explore timber temple halls and tranquil lotus courtyards in Diamond Hill.'],
 ['Nan_Lian_Garden','Wong Tai Sin','Parks','Follow landscaped paths past ponds, rocks and a golden pavilion.'],
 ['Kowloon_Park','Yau Tsim Mong','Parks','Take a green break from Tsim Sha Tsui among gardens and shaded paths.'],
 ['Hong_Kong_Space_Museum','Yau Tsim Mong','Museums','Discover astronomy beneath the distinctive dome on the Tsim Sha Tsui waterfront.'],
 ['Hong_Kong_Science_Museum','Yau Tsim Mong','Museums','Explore science through interactive exhibits in Tsim Sha Tsui East.'],
 ['Hong_Kong_Museum_of_History','Yau Tsim Mong','Museums','Discover stories from Hong Kong’s past in Tsim Sha Tsui East.'],
 ['Hong_Kong_Maritime_Museum','Central and Western','Museums','Explore maritime heritage beside the Central waterfront.'],
 ['Tian_Tan_Buddha','Islands','Attractions','Visit the large bronze Buddha above Ngong Ping on Lantau Island.'],
 ['Po_Lin_Monastery','Islands','Attractions','Discover monastery halls and mountain scenery on the Ngong Ping plateau.'],
 ['Hong_Kong_Wetland_Park','Yuen Long','Parks','Explore wetland habitats along boardwalks and nature trails.'],
 ['Man_Mo_Temple','Central and Western','Attractions','Visit a historic temple on Hollywood Road in Sheung Wan.']
];
const file=new URL('../database/003_places.json',import.meta.url);
try{
 if(process.argv.includes('--fetch')){
  const records=[];
  for(const [title,district,category,description] of entries){
   const response=await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+title,{signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error(title+': metadata HTTP '+response.status);
   const p=await response.json();
   if(!p.coordinates||!p.originalimage?.source){console.log('Skipped '+title+': incomplete source data');continue}
   records.push({name:p.title,district,category,description,latitude:p.coordinates.lat,longitude:p.coordinates.lon,image_url:p.originalimage.source,image_source_url:p.content_urls.desktop.page,metadata_source:response.url});
  }
  await writeFile(file,JSON.stringify(records,null,2)+'\n');console.log('Fetched '+records.length+' source-backed places.');
 }else{
  const records=JSON.parse(await readFile(file,'utf8'));
  const db=await pool.getConnection();let added=0;
  try{
   await db.beginTransaction();
   const [[destination]]=await db.execute('SELECT id FROM destinations WHERE name=? AND country_code=?',['Hong Kong','HK']);
   if(!destination)throw Error('Hong Kong destination not found');
   for(const p of records){
    const [[existing]]=await db.execute('SELECT id FROM places WHERE destination_id=? AND name=?',[destination.id,p.name]);
    if(existing)continue;
    const [result]=await db.execute('INSERT INTO places(destination_id,name,district,description,latitude,longitude,image_url,image_source_url) VALUES(?,?,?,?,?,?,?,?)',[destination.id,p.name,p.district,p.description,p.latitude,p.longitude,p.image_url,p.image_source_url]);
    await db.execute('INSERT IGNORE INTO categories(name) VALUES(?)',[p.category]);
    await db.execute('INSERT INTO place_categories(place_id,category_id) SELECT ?,id FROM categories WHERE name=?',[result.insertId,p.category]);added++;
   }
   await db.commit();console.log('Added '+added+' places. Existing places and user data preserved.');
  }catch(e){await db.rollback();throw e}finally{db.release()}
 }
}finally{await pool.end()}

