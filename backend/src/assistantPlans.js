import {randomUUID} from 'node:crypto';
import {jsonSchema} from 'ai';
import {fail, transaction} from './access.js';

const object = properties => ({type:'object', additionalProperties:false, properties, required:Object.keys(properties)});
export const answerSchema = jsonSchema(object({
  reply:{type:'string',minLength:1,maxLength:8000},
  plan:{anyOf:[{type:'null'},object({
    name:{type:'string',minLength:1,maxLength:120},
    destination_id:{type:'integer',minimum:1},
    budget:{type:'number',minimum:0,maximum:9999999999.99},
    days:{type:'array',minItems:1,maxItems:14,items:object({
      items:{type:'array',minItems:1,maxItems:6,items:object({
        place_id:{type:'integer',minimum:1},
        arrival_time:{type:'string',pattern:'^([01][0-9]|2[0-3]):[0-5][0-9]$'},
        transport:{type:'string',enum:['Walking','Public transit','Taxi']},
        note:{type:'string',maxLength:500},
      })},
    })},
  })]},
}));


export function validatePlan(plan, catalogue) {
  if (!plan || typeof plan.name!=='string' || !plan.name.trim() || plan.name.length>120 || !Number.isSafeInteger(plan.destination_id) ||
      typeof plan.budget!=='number' || !Number.isFinite(plan.budget) || plan.budget<0 || plan.budget>9999999999.99 ||
      Math.abs(plan.budget*100-Math.round(plan.budget*100))>0.0001 || !Array.isArray(plan.days) || !plan.days.length || plan.days.length>14) throw fail(502,'The suggested itinerary was invalid. Please ask for a new plan.');
  const places=new Map(catalogue.map(p=>[p.id,p]));
  const days=plan.days.map(day=>{
    if(!Array.isArray(day?.items)||!day.items.length||day.items.length>6)throw fail(502,'Invalid itinerary day');
    const seen=new Set();let previous='';
    return {items:day.items.map(item=>{
      const place=places.get(item.place_id);
      if(!place||place.destination_id!==plan.destination_id||seen.has(item.place_id)||
        typeof item.arrival_time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.arrival_time)||item.arrival_time<previous||
        !['Walking','Public transit','Taxi'].includes(item.transport)||typeof item.note!=='string'||item.note.length>500)throw fail(502,'Invalid itinerary stop');
      seen.add(item.place_id);previous=item.arrival_time;
      return {place_id:place.id,name:place.name,arrival_time:item.arrival_time,transport:item.transport,note:item.note};
    })};
  });
  return {name:plan.name.trim(),destination_id:plan.destination_id,budget:plan.budget,days};
}

export function tripDates(start, count) {
  if(typeof start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start||start<'1000-01-01')throw fail(400,'Choose a valid start date.');
  const end=new Date(Date.parse(start)+(count-1)*86400000).toISOString().slice(0,10);
  if(end.length!==10||end>'9999-12-31')throw fail(400,'Choose a valid start date.');
  return {start_date:start,end_date:end};
}

export async function saveAssistantPlan(userId, plan, dates) {
  return transaction(async db=>{
    const [modes]=await db.query('SELECT id,name FROM transport_modes');
    const modesByName=new Map(modes.map(m=>[m.name,m.id]));
    const [trip]=await db.execute('INSERT INTO trips(user_id,destination_id,name,start_date,end_date,budget) VALUES(?,?,?,?,?,?)',
      [userId,plan.destination_id,plan.name,dates.start_date,dates.end_date,plan.budget]);
    for(const [index,day] of plan.days.entries()){
      const [created]=await db.execute('INSERT INTO trip_days(trip_id,day_number) VALUES(?,?)',[trip.insertId,index+1]);
      for(const [position,item] of day.items.entries()){
        const [[place]]=await db.execute('SELECT destination_id FROM places WHERE id=? FOR SHARE',[item.place_id]);
        if(!place||place.destination_id!==plan.destination_id||!modesByName.has(item.transport))throw fail(409,'A place or transport option changed. Please generate a fresh plan.');
        await db.execute('INSERT INTO itinerary_items(trip_day_id,place_id,position,arrival_time,transport_mode_id,note) VALUES(?,?,?,?,?,?)',
          [created.insertId,item.place_id,position+1,item.arrival_time,modesByName.get(item.transport),item.note||null]);
      }
    }
    return {id:trip.insertId,version:1,...dates};
  });
}



export function createPlanStore({save=saveAssistantPlan,now=Date.now}={}) {
  const drafts=new Map();
  function prune(){for(const [id,draft] of drafts)if(draft.expires<=now()&&!draft.pending)drafts.delete(id);}
  return {
    offer(userId,plan){
      prune();
      const own=[...drafts.values()].filter(d=>d.userId===userId);
      if(own.length>=10||drafts.size>=1000)throw fail(429,'Too many itinerary proposals. Please try again later.');
      const id=randomUUID(),expires=now()+60*60*1000;
      drafts.set(id,{userId,plan,expires});
      return {id,expiresAt:new Date(expires).toISOString(),...plan};
    },
    async confirm(userId,id,body){
      prune();const draft=drafts.get(id);
      if(!draft||draft.userId!==userId)throw fail(410,'This proposal is no longer available. Please generate a fresh plan.');
      if(body?.confirmed!==true)throw fail(400,'Please confirm the itinerary before saving.');
      const dates=tripDates(body.start_date,draft.plan.days.length);
      if(draft.start&&draft.start!==dates.start_date)throw fail(409,'This proposal has already been submitted with a different date.');
      if(draft.saved)return draft.saved;
      if(!draft.pending){
        draft.start=dates.start_date;
        draft.pending=Promise.resolve().then(()=>save(userId,draft.plan,dates)).then(result=>{draft.saved=result;return result}).catch(error=>{draft.start=null;throw error}).finally(()=>{draft.pending=null});
      }
      return draft.pending;
    },
  };
}
