import {request} from './api.js';

const modeNames=['Walking','Public transit','Taxi'];
export async function loadAccount(token,places) {
  const [listing,saved,visited]=await Promise.all([request('/trips',token),request('/saved',token),request('/visited',token)]);
  const placeId=id=>places.find(p=>p.databaseId===id)?.id||'db-'+id;
  const snapshots=await Promise.all(listing.trips.map(async row=>{
    const detail=await request('/trips/'+row.id,token);
    const budget=await request('/trips/'+row.id+'/budget',token);
    if(detail.trip.version!==budget.version)throw Error('Trip changed while loading. Please reload.');
    return {trip:{id:String(row.id),name:detail.trip.name,start:detail.trip.start_date.slice(0,10),version:budget.version,destinationId:row.destination_id,accessRole:row.access_role||'owner'},
      days:detail.days.map(d=>d.items.map(i=>({id:placeId(i.place_id),time:i.arrival_time?.slice(0,5)||'',transport:modeNames[i.transport_mode_id-1]||'Walking',note:i.note}))),
      budget:Number(budget.summary?.budget||0),expenses:budget.expenses.map(e=>({id:e.id,name:e.name,planned:Number(e.planned_amount),actual:Number(e.actual_amount),categoryId:e.category_id}))};
  }));
  return {...(snapshots[0]||{trip:{id:null,name:'New trip',start:new Date().toISOString().slice(0,10)},days:[[]],budget:0,expenses:[]}),trips:snapshots.slice(1),saved:saved.places.map(p=>placeId(p.place_id)),notes:Object.fromEntries(saved.places.map(p=>[placeId(p.place_id),p.note||''])),visited:visited.destinations.map(d=>d.name)};
}


export async function saveAccount(token,data,places,checkpoint) {
  const dbId=id=>{const value=places.find(p=>p.id===id)?.databaseId;if(!value)throw Error('Place catalog is unavailable. Reload before saving.');return value};
  const snapshots=[data,...data.trips];
  for(const snapshot of snapshots){
    if(snapshot.trip?.accessRole==='viewer')continue;
    if(!snapshot.trip?.id && snapshot.trip?.name==='New trip' && snapshot.days.every(d=>!d.length) && !snapshot.expenses.length && !snapshot.budget)continue;
    const end=new Date(snapshot.trip.start+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+snapshot.days.length-1);
    const body={name:snapshot.trip.name,destination_id:snapshot.trip.destinationId||1,start_date:snapshot.trip.start,end_date:end.toISOString().slice(0,10)};
    const existing=snapshot.trip.version;
    const result=await request('/trips'+(existing?'/'+snapshot.trip.id:''),token,existing?'PUT':'POST',{...body,...(existing?{version:existing}:{})});
    snapshot.trip={...snapshot.trip,id:String(result.id||snapshot.trip.id),version:result.version};checkpoint(data);
    for(const [index,day] of snapshot.days.entries()){
      const result=await request(`/trips/${snapshot.trip.id}/days/${index+1}/items`,token,'PUT',{version:snapshot.trip.version,items:day.map(i=>({place_id:dbId(i.id),arrival_time:i.time||null,transport_mode_id:modeNames.indexOf(i.transport)+1,note:i.note||null}))});
      snapshot.trip.version=result.version;checkpoint(data);
    }
    const resultBudget=await request(`/trips/${snapshot.trip.id}/budget`,token,'PUT',{version:snapshot.trip.version,budget:snapshot.budget,expenses:snapshot.expenses.map(e=>({name:e.name,planned_amount:e.planned,actual_amount:e.actual,category_id:e.categoryId||null}))});
    snapshot.trip.version=resultBudget.version;checkpoint(data);
  }
  const existing=await request('/saved',token);
  const desired=data.saved.map(dbId);
  for(const p of existing.places)if(!desired.includes(p.place_id))await request('/saved/'+p.place_id,token,'DELETE');
  for(const id of data.saved)await request('/saved/'+dbId(id),token,'PUT',{note:data.notes[id]||''});
}
