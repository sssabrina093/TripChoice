import {places as demoPlaces} from './data';
import {request} from './api';
export function mapPlace(p){const old=demoPlaces.find(d=>d.id===({1:'park',2:'museum',3:'avenue'}[p.id]));return {...p,id:old?.id||'db-'+p.id,databaseId:p.id,category:p.categories||'',image:p.image_url||old?.image,photoSource:p.image_source_url||old?.photoSource,credit:old?.credit||''}}
export async function loadCatalog(signal){
 const first=await request('/places?pageSize=100',null,'GET',undefined,{signal});
 const remaining=await Promise.all(Array.from({length:Math.max(0,(first.pages||1)-1)},(_,i)=>request(`/places?pageSize=100&page=${i+2}`,null,'GET',undefined,{signal})));
 return [...first.places,...remaining.flatMap(r=>r.places)].map(mapPlace);
}
