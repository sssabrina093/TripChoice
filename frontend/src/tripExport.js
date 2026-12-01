const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const amount=value=>new Intl.NumberFormat('en-HK',{maximumFractionDigits:2}).format(Number(value)||0);
function date(start,offset){const d=new Date(start+'T12:00:00Z');if(!Number.isFinite(d.getTime()))return '';d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)}


export function tripDocument(data,places,categories=[],draft=false){
 const trip=data.trip,lookup=new Map(places.map(p=>[p.id,p]));
 const exportedAt=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
 const planned=data.expenses.reduce((sum,e)=>sum+(Number(e.planned)||0),0),actual=data.expenses.reduce((sum,e)=>sum+(Number(e.actual)||0),0),remaining=(Number(data.budget)||0)-actual;
 const days=data.days.map((items,i)=>`<section><h2>Day ${i+1} · ${date(trip.start,i)}</h2>${items.length?`<ol>${items.map(item=>{const place=lookup.get(item.id);return `<li><h3>${escape(place?.name||'Unavailable place')}</h3><p>${escape(item.time||'Time not set')} · ${escape(item.transport||'Transport not set')}${place?.district?' · '+escape(place.district):''}</p>${item.note?`<p class="note">${escape(item.note)}</p>`:''}</li>`}).join('')}</ol>`:'<p>No stops planned.</p>'}</section>`).join('');
 const rows=data.expenses.map(e=>`<tr><td>${escape(e.name)}</td><td>${escape(categories.find(c=>c.id===e.categoryId)?.name||(e.categoryId?'Category '+e.categoryId:'Uncategorized'))}</td><td class="number">${amount(e.planned)}</td><td class="number">${amount(e.actual)}</td></tr>`).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(trip.name)} · TripChoice</title><style>
 *{box-sizing:border-box}body{font:15px/1.6 system-ui,sans-serif;color:#203b30;margin:0;background:#fff}main{max-width:900px;margin:auto;padding:36px}h1{font-size:30px;line-height:1.2;overflow-wrap:anywhere}h2{font-size:20px;border-bottom:1px solid #bfcfc3;padding-bottom:8px}h3{font-size:16px;margin:0}p{margin:8px 0}li{padding:10px 0;break-inside:avoid}section{margin:26px 0}.note{white-space:pre-wrap;overflow-wrap:anywhere}.totals{display:flex;flex-wrap:wrap;gap:24px;padding:18px;background:#edf3ed;border-radius:12px}.totals div{min-width:150px}.totals strong{display:block;font-size:24px}.muted{color:#52675b}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{text-align:left;padding:12px 8px;border-bottom:1px solid #c6d3ca;overflow-wrap:anywhere}.number{text-align:right}thead{display:table-header-group}tr{break-inside:avoid}footer{margin-top:30px;font-size:12px;color:#52675b}/* Explicit margin content replaces browser title/URL while keeping date and pagination. */
 @page{
  size:A4;margin:16mm;
  @top-left{content:"${exportedAt}";font:8pt Arial,sans-serif;color:#555}
  @top-center{content:""}
  @top-right{content:""}
  @bottom-left{content:""}
  @bottom-center{content:""}
  @bottom-right{content:counter(page) " / " counter(pages);font:8pt Arial,sans-serif;color:#555}
 }
 @media print{main{padding:0;max-width:none}h2,h3{break-after:avoid}body{font-size:11pt}.totals{print-color-adjust:exact}}@media(max-width:500px){main{padding:20px}th,td{padding:8px 4px;font-size:12px}}
 </style></head><body><main><p class="muted">TRIPCHOICE · TRAVEL PLAN</p><h1>${escape(trip.name)}</h1><p>${date(trip.start,0)} – ${date(trip.start,data.days.length-1)} · ${data.days.length} days</p><p class="muted">${draft?'Current draft · may include changes not saved to your account.':'Itinerary snapshot · exported from the currently loaded trip.'}</p>${days}<section><h2>Budget · HKD</h2><div class="totals"><div>Total budget<strong>${amount(data.budget)}</strong></div><div>Planned<strong>${amount(planned)}</strong></div><div>Actual<strong>${amount(actual)}</strong></div></div><p>${remaining<0?'Over budget':'Remaining budget'}: HK$${amount(Math.abs(remaining))}</p>${rows?`<table><thead><tr><th>Item</th><th>Category</th><th class="number">Planned (HKD)</th><th class="number">Actual (HKD)</th></tr></thead><tbody>${rows}</tbody></table>`:'<p>No expenses recorded.</p>'}</section><footer>TripChoice · Keep this itinerary for your journey.</footer></main></body></html>`;
}
export function exportFilename(name){return (String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/g,'').slice(0,80)||'TripChoice-itinerary')+'.html'}
