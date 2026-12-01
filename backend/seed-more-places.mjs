import {readFile,writeFile} from 'node:fs/promises';
import {pool} from './src/db.js';


const entries=[
 ['Ocean_Park_Hong_Kong','Ocean Park Hong Kong','Southern',['Attractions','Theme Parks'],'Explore a hillside theme park with marine exhibits and rides on Hong Kong Island.'],
 ['Hong_Kong_Disneyland','Hong Kong Disneyland','Islands',['Attractions','Theme Parks'],'Spend a day exploring themed lands and attractions at Penny’s Bay on Lantau Island.'],
 ['M+','M+','Yau Tsim Mong',['Museums'],'Discover visual art, design and moving-image culture in the West Kowloon Cultural District.'],
 ['Hong_Kong_Palace_Museum','Hong Kong Palace Museum','Yau Tsim Mong',['Museums'],'Explore Chinese art and cultural collections beside the West Kowloon waterfront.'],
 ['Tai_Kwun','Tai Kwun','Central and Western',['Attractions','Heritage'],'Explore heritage buildings, courtyards and art spaces in the former Central Police Station compound.'],
 ['PMQ_(Hong_Kong)','PMQ','Central and Western',['Attractions','Heritage'],'Browse design studios and creative shops in a restored former police married quarters building.'],
 ['Central_Market_(Hong_Kong)','Central Market','Central and Western',['Attractions','Heritage'],'Discover shops and food outlets inside a revitalised historic market building in Central.'],
 ['Stanley_Market','Stanley Market','Southern',['Attractions','Markets'],'Browse market lanes and continue to the nearby Stanley waterfront.'],
 ['Repulse_Bay','Repulse Bay','Southern',['Attractions','Beaches'],'Enjoy a sandy bay and a coastal stroll on the south side of Hong Kong Island.'],
 ['Shek_O','Shek O','Southern',['Attractions','Beaches'],'Explore a seaside village and sandy beach on the southeastern coast of Hong Kong Island.'],
 ['Big_Wave_Bay,_Southern_District','Big Wave Bay','Southern',['Attractions','Beaches'],'Visit a small coastal bay near Shek O, with beach scenery and nearby walking routes.'],
 ["Dragon%27s_Back",'Dragon’s Back','Southern',['Attractions','Hiking'],'Walk a ridge trail with coastal views above southeastern Hong Kong Island.'],
 ['Tai_O','Tai O','Islands',['Attractions','Heritage'],'Explore the lanes, waterways and stilt-house scenery of a fishing village on western Lantau Island.'],
 ['Cheung_Chau','Cheung Chau','Islands',['Attractions','Islands'],'Discover harbourfront lanes, village temples and coastal walks on this outlying island.'],
 ['Lamma_Island','Lamma Island','Islands',['Attractions','Islands'],'Plan an island day around village lanes, coastal paths and seaside scenery.'],
 ['Ngong_Ping_360','Ngong Ping 360','Islands',['Attractions'],'Take in Lantau scenery along the cable-car route between Tung Chung and Ngong Ping.'],
 ['Ten_Thousand_Buddhas_Monastery','Ten Thousand Buddhas Monastery','Sha Tin',['Attractions','Heritage'],'Climb a hillside path lined with Buddhist statues to a monastery complex in Sha Tin.'],
 ['Hong_Kong_Heritage_Museum','Hong Kong Heritage Museum','Sha Tin',['Museums'],'Explore art, history and cultural heritage in a museum near the Shing Mun River.'],
 ['Hong_Kong_Railway_Museum','Hong Kong Railway Museum','Tai Po',['Museums','Heritage'],'Discover railway history at the former Tai Po Market railway station.'],
 ['Tai_Po_Waterfront_Park','Tai Po Waterfront Park','Tai Po',['Parks'],'Enjoy open lawns, gardens and waterside paths beside Tolo Harbour.'],
 ['Kowloon_Walled_City_Park','Kowloon Walled City Park','Kowloon City',['Parks','Heritage'],'Walk landscaped gardens and discover traces of the former Kowloon Walled City.'],
 ['Victoria_Park,_Hong_Kong','Victoria Park','Wan Chai',['Parks'],'Take a break among lawns, paths and recreation areas in Causeway Bay.'],
 ['Hong_Kong_Zoological_and_Botanical_Gardens','Hong Kong Zoological and Botanical Gardens','Central and Western',['Parks'],'Explore historic gardens, plant collections and animal exhibits above Central.'],
 ['Lion_Rock','Lion Rock','Wong Tai Sin',['Attractions','Hiking'],'Explore the rugged ridge above Kowloon; prepare for a demanding outdoor hike.'],
 ['Wong_Tai_Sin_Temple','Wong Tai Sin Temple','Wong Tai Sin',['Attractions','Heritage'],'Discover a colourful temple complex and courtyards in Wong Tai Sin.'],
 ['Temple_Street,_Hong_Kong','Temple Street','Yau Tsim Mong',['Attractions','Markets'],'Explore a lively street known for market stalls and local food in Jordan and Yau Ma Tei.'],
 ['Tung_Choi_Street','Ladies’ Market (Tung Choi Street)','Yau Tsim Mong',['Attractions','Markets'],'Browse the stalls of the Ladies’ Market along Tung Choi Street in Mong Kok.'],
 ['Golden_Bauhinia_Square','Golden Bauhinia Square','Wan Chai',['Attractions'],'See the golden bauhinia sculpture beside the Wan Chai harbourfront.'],
 ['Blue_House_(Hong_Kong)','Blue House','Wan Chai',['Attractions','Heritage'],'Discover a distinctive historic tenement building and neighbourhood heritage in Wan Chai.'],
 ['Ping_Shan_Heritage_Trail','Ping Shan Heritage Trail','Yuen Long',['Attractions','Heritage'],'Follow a heritage route linking historic village buildings and monuments in Ping Shan.'],
 ['Tai_Mei_Tuk','Tai Mei Tuk','Tai Po',['Attractions'],'Enjoy reservoir-side scenery and waterfront paths near Plover Cove.'],
 ['Kadoorie_Farm_and_Botanic_Garden','Kadoorie Farm and Botanic Garden','Tai Po',['Parks'],'Explore hillside gardens and nature-conservation displays near Lam Tsuen.'],
 ['Hong_Kong_Space_Museum','Hong Kong Space Museum','Yau Tsim Mong',['Museums'],'Explore astronomy and space science beneath the distinctive waterfront dome.'],
 ['Hong_Kong_Science_Museum','Hong Kong Science Museum','Yau Tsim Mong',['Museums'],'Discover science through exhibits in Tsim Sha Tsui East.'],
 ['Hong_Kong_Museum_of_History','Hong Kong Museum of History','Yau Tsim Mong',['Museums'],'Explore Hong Kong’s history through museum exhibitions in Tsim Sha Tsui East.'],
 ['Dr_Sun_Yat-sen_Museum','Dr Sun Yat-sen Museum','Central and Western',['Museums','Heritage'],'Explore the life and legacy of Sun Yat-sen in a historic building in Mid-Levels.'],
 ['Hong_Kong_Museum_of_Medical_Sciences','Hong Kong Museum of Medical Sciences','Central and Western',['Museums','Heritage'],'Discover local medical history in a historic red-brick building in Sheung Wan.'],
 ['Hong_Kong_Global_Geopark','Hong Kong UNESCO Global Geopark','Sai Kung',['Attractions','Hiking'],'Discover volcanic rock landscapes and coastal geology; choose a specific visitor route before travelling.'],
];
const file=new URL('../database/006_more_places.json',import.meta.url);
function validate(records){
 if(!Array.isArray(records)||!records.length)throw Error('No verified records');
 const names=new Set();
 for(const p of records){
  if(!p.name||p.name.length>180||names.has(p.name.toLowerCase())||!p.district||!p.description||!p.categories?.length||
    !Number.isFinite(p.latitude)||p.latitude<22||p.latitude>22.65||!Number.isFinite(p.longitude)||p.longitude<113.8||p.longitude>114.5||
    !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(p.image_url)||!p.metadata_source||!p.image_source_url)throw Error('Invalid record: '+p.name);
  names.add(p.name.toLowerCase());
 }
}
async function sourcePages(){
 const titles=entries.map(e=>decodeURIComponent(e[0]).replaceAll('_',' '));
 const url='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',prop:'coordinates|pageimages|info|pageprops',inprop:'url',piprop:'thumbnail|original',pithumbsize:'640',titles:titles.join('|')});
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Batch metadata HTTP '+response.status);
 const result=await response.json();if(result.error)throw Error(result.error.info);
 const aliases=new Map([...(result.query.normalized||[]),...(result.query.redirects||[])].map(a=>[a.from,a.to]));
 const pages=result.query.pages;
 const ids=pages.filter(p=>!p.coordinates?.length&&p.pageprops?.wikibase_item).map(p=>p.pageprops.wikibase_item);
 if(ids.length){
  const extra=await fetch('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',format:'json',ids:ids.join('|'),props:'claims'}),{signal:AbortSignal.timeout(30000)});
  if(!extra.ok)throw Error('Coordinate metadata HTTP '+extra.status);
  const entities=(await extra.json()).entities;
  for(const page of pages)if(!page.coordinates?.length){const value=entities?.[page.pageprops?.wikibase_item]?.claims?.P625?.find(c=>c.rank!=='deprecated'&&c.mainsnak.datavalue)?.mainsnak.datavalue.value;if(value)page.coordinates=[{lat:value.latitude,lon:value.longitude}]}
 }
 return new Map(titles.map(title=>{let target=title;for(let n=0;n<4&&aliases.has(target);n++)target=aliases.get(target);return [title,pages.find(p=>p.title===target)]}));
}
async function fetchRecord([title,name,district,categories,description],pages){
 const page=pages.get(decodeURIComponent(title).replaceAll('_',' '));
 if(!page?.coordinates?.length||!page.original?.source)throw Error('source coordinates/photo missing');
 const image_url=(page.thumbnail?.source||page.original.source).split('?')[0];
 const image=await fetch(image_url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
 if(!image.ok||!image.headers.get('content-type')?.startsWith('image/'))throw Error('photo HTTP '+image.status);
 return {name,district,categories,description,latitude:page.coordinates[0].lat,longitude:page.coordinates[0].lon,image_url,
  image_source_url:'https://commons.wikimedia.org/wiki/File:'+page.original.source.split('/').at(-1).split('?')[0],
  metadata_source:page.fullurl,source_page:page.fullurl,verified_on:'2026-11-30'};
}
async function useScenicPhotos(records){
 const choices=new Map([
  ['Tai Kwun','File:Tai Kwun Parade Ground 201806.jpg'],
  ['Lamma Island','File:1 lamma island panorama 2011.jpg'],
  ['Hong Kong UNESCO Global Geopark','File:Hexagonal volcanic tuffs at East Dam of High Island Reservoir 1.jpg'],
 ]);
 const response=await fetch('https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'960',titles:[...choices.values()].join('|')}),{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Photo metadata HTTP '+response.status);
 const pages=(await response.json()).query.pages;
 for(const p of records){
  const title=choices.get(p.name);if(!title)continue;
  const image=pages.find(page=>page.title===title)?.imageinfo?.[0];if(!image)throw Error('Missing scenic photo: '+p.name);
  const url=image.thumburl||image.url,check=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
  if(!check.ok)throw Error('Scenic photo HTTP '+check.status);
  p.image_url=url;p.image_source_url=image.descriptionurl;
  p.image_license=image.extmetadata?.LicenseShortName?.value||'';
  p.image_author=(image.extmetadata?.Artist?.value||'').replace(/<[^>]*>/g,'');
 }
}
try{
 if(process.argv.includes('--refresh-photos')){
  const records=JSON.parse(await readFile(file,'utf8'));await useScenicPhotos(records);validate(records);await writeFile(file,JSON.stringify(records,null,2)+'\n');console.log('Verified scenic photographs for Tai Kwun, Lamma Island and the geopark.');
 }else if(process.argv.includes('--fetch')){
  const pages=await sourcePages(),records=[],skipped=[];
  for(let i=0;i<entries.length;i+=3){
   const batch=await Promise.allSettled(entries.slice(i,i+3).map(entry=>fetchRecord(entry,pages)));
   batch.forEach((result,j)=>{const name=entries[i+j][1];if(result.status==='fulfilled'){records.push(result.value);console.log('Verified '+name)}else{skipped.push({name,reason:result.reason.message});console.log('Skipped '+name+': '+result.reason.message)}});
  }
  await useScenicPhotos(records);validate(records);await writeFile(file,JSON.stringify(records,null,2)+'\n');
  console.log(JSON.stringify({verified:records.length,skipped}));
 }else{
  const records=JSON.parse(await readFile(file,'utf8'));validate(records);
  const db=await pool.getConnection();let added=0,existing=0;
  try{
   await db.beginTransaction();
   const [[destination]]=await db.execute('SELECT id FROM destinations WHERE name=? AND country_code=? FOR UPDATE',['Hong Kong','HK']);
   if(!destination)throw Error('Hong Kong destination not found');
   for(const p of records){
    const [[found]]=await db.execute('SELECT id FROM places WHERE destination_id=? AND name=?',[destination.id,p.name]);
    let id=found?.id;
    if(!id){const [row]=await db.execute('INSERT INTO places(destination_id,name,district,description,latitude,longitude,image_url,image_source_url) VALUES(?,?,?,?,?,?,?,?)',[destination.id,p.name,p.district,p.description,p.latitude,p.longitude,p.image_url,p.image_source_url]);id=row.insertId;added++}else existing++;
    for(const name of p.categories){
     await db.execute('INSERT IGNORE INTO categories(name) VALUES(?)',[name]);
     await db.execute('INSERT IGNORE INTO place_categories(place_id,category_id) SELECT ?,id FROM categories WHERE name=?',[id,name]);
    }
   }
   await db.commit();
   const [[{total}]]=await db.query('SELECT COUNT(*) AS total FROM places');
   const [categories]=await db.query('SELECT c.name,COUNT(pc.place_id) AS places FROM categories c LEFT JOIN place_categories pc ON pc.category_id=c.id GROUP BY c.id,c.name ORDER BY c.name');
   console.log(JSON.stringify({added,existing,total,categories},null,2));
  }catch(error){await db.rollback();throw error}finally{db.release()}
 }
}finally{await pool.end()}
