import {readFile,writeFile} from 'node:fs/promises';
import {pool} from './src/db.js';

const file=new URL('../database/005_malls.json',import.meta.url);
const entries=[
 ['Harbour_City_(Hong_Kong)','Harbour City','Yau Tsim Mong','Explore shopping and dining along the Tsim Sha Tsui waterfront on Canton Road.','https://www.harbourcity.com.hk/en/explore-hc/about/our-story/'],
 ['K11_Musea','K11 MUSEA','Yau Tsim Mong','Discover shops, dining and art-inspired spaces at Victoria Dockside, 18 Salisbury Road.','https://www.k11musea.com/visit'],
 ['Pacific_Place_(Hong_Kong)','Pacific Place','Central and Western','Browse shops and restaurants at 88 Queensway, above Admiralty MTR station.','https://www.pacificplace.com.hk/en/locationandparking'],
 ['Times_Square_(Hong_Kong)','Times Square','Wan Chai','Visit the shopping complex at 1 Matheson Street in Causeway Bay.','https://timessquare.com.hk/contact-us/'],
 ['Cityplaza','Cityplaza','Eastern','Shop and dine at 18 Taikoo Shing Road, with a cinema and indoor ice rink.','https://www.cityplaza.com/en/about-cityplaza/intro-contact-us'],
 ['Festival_Walk','Festival Walk','Sham Shui Po','Explore the shopping mall at 80 Tat Chee Avenue in Kowloon Tong.','https://www.festivalwalk.com.hk/en/contact-us']
];
try{
 if(process.argv.includes('--fetch')){
  const records=[];
  for(const [title,name,district,description,official_source] of entries){
   const url='https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(title);
   const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error(title+': HTTP '+response.status);
   const p=await response.json();
   if(!p.coordinates||!p.originalimage?.source)throw Error(title+': coordinates or photo missing');
   let image_url=(p.thumbnail?.source||p.originalimage.source).replace(/\/\d+px-/,'/960px-');
   let image_source_url='https://commons.wikimedia.org/wiki/File:'+p.originalimage.source.split('/').at(-1).split('?')[0];
   if(title==='Times_Square_(Hong_Kong)'){
    image_url='https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Times_Square%2C_Hong_Kong.jpg/960px-Times_Square%2C_Hong_Kong.jpg';
    image_source_url='https://commons.wikimedia.org/wiki/File:Times_Square,_Hong_Kong.jpg';
   }
   records.push({name,district,category:'Shopping Malls',description,latitude:p.coordinates.lat,longitude:p.coordinates.lon,image_url,image_source_url,metadata_source:url,official_source});
   console.log('Fetched '+name);
  }
  await writeFile(file,JSON.stringify(records,null,2)+'\n');
 }else{
  const records=JSON.parse(await readFile(file,'utf8'));
  const db=await pool.getConnection();let added=0;
  try{
   await db.beginTransaction();
   const [[category]]=await db.execute('SELECT id FROM categories WHERE name=? FOR UPDATE',['Shopping Malls']);
   const [[destination]]=await db.execute('SELECT id FROM destinations WHERE name=? AND country_code=?',['Hong Kong','HK']);
   if(!category||!destination)throw Error('Existing Shopping Malls category and Hong Kong destination are required.');
   for(const p of records){
    if(!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||p.latitude<22||p.latitude>23||p.longitude<113||p.longitude>115)throw Error('Invalid Hong Kong coordinates');
    const [[existing]]=await db.execute('SELECT id FROM places WHERE destination_id=? AND name=?',[destination.id,p.name]);
    let id=existing?.id;
    if(!id){const [r]=await db.execute('INSERT INTO places(destination_id,name,district,description,latitude,longitude,image_url,image_source_url) VALUES(?,?,?,?,?,?,?,?)',[destination.id,p.name,p.district,p.description,p.latitude,p.longitude,p.image_url,p.image_source_url]);id=r.insertId;added++}
    await db.execute('INSERT IGNORE INTO place_categories(place_id,category_id) VALUES(?,?)',[id,category.id]);
   }
   await db.commit();
   const [rows]=await db.execute('SELECT p.id,p.name,p.district,p.latitude,p.longitude FROM places p JOIN place_categories pc ON pc.place_id=p.id WHERE pc.category_id=? ORDER BY p.id',[category.id]);
   console.log(JSON.stringify({added,categoryId:category.id,places:rows},null,2));
  }catch(e){await db.rollback();throw e}finally{db.release()}
 }
}finally{await pool.end()}
