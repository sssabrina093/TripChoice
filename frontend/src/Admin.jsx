import React, {useEffect, useState} from 'react';
import {request} from './api';
import {loadCatalog} from './catalogData';
import Modal from './Modal';
import './admin.css';

const blank = {name:'', district:'', description:'', latitude:'', longitude:'', destination_id:1, image_url:'', image_source_url:'', category_ids:[]};
const pageSize = 6;

function PlaceFields({draft, setDraft, categories, destinations, busy, error, onSave, onCancel}) {
 const change = (key, value) => setDraft(previous => ({...previous, [key]:value}));
 return <form className="adminPlaceForm" aria-label={draft.id ? 'Edit place details' : 'New place details'} onSubmit={onSave}>
  <fieldset disabled={busy}>
   <span className="adminEditingLabel">{draft.id ? 'Editing place' : 'New place'}</span>
   <label>Name<input autoFocus required maxLength={180} value={draft.name} onChange={e=>change('name',e.target.value)}/></label>
   <label>District<input required maxLength={120} value={draft.district} onChange={e=>change('district',e.target.value)}/></label>
   <label>Description<textarea required maxLength={10000} rows={4} value={draft.description} onChange={e=>change('description',e.target.value)}/></label>
   <fieldset className="adminCategoryChoices"><legend>Categories · choose at least one</legend><div>{categories.map(c=><label key={c.id}><input type="checkbox" checked={draft.category_ids.includes(c.id)} onChange={e=>change('category_ids',e.target.checked ? [...draft.category_ids,c.id] : draft.category_ids.filter(id=>id!==c.id))}/>{c.name}</label>)}</div></fieldset>
   <details className="adminPlaceDetails" open={!draft.id}>
    <summary>Location &amp; photo</summary>
    <label>Destination<select value={draft.destination_id} onChange={e=>change('destination_id',e.target.value)}>{destinations.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
    <div className="adminCoordinates">{[['latitude','Latitude',90],['longitude','Longitude',180]].map(([key,label,limit])=><label key={key}>{label}<input type="number" required step="0.000001" min={-limit} max={limit} value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}</div>
    {[['image_url','Image URL (HTTPS)'],['image_source_url','Photo source URL (HTTPS)']].map(([key,label])=><label key={key}>{label}<input type="url" maxLength={2048} value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}
   </details>
   {error&&<p role="alert">{error}</p>}
   <div className="adminCardActions"><button type="button" onClick={onCancel}>Cancel</button><button className="adminSave" disabled={!draft.category_ids.length}>{busy?'Saving…':'Save place'}</button></div>
  </fieldset>
 </form>;
}

export default function Admin({session,onChanged}) {
 const [stats,S]=useState(null), [places,P]=useState([]), [categories,C]=useState([]), [destinations,D]=useState([]);
 const [error,E]=useState(''), [busy,B]=useState(false), [editing,F]=useState(null), [categoryEditor,G]=useState(null), [remove,R]=useState(null);
 const [query,Q]=useState(''), [category,K]=useState(''), [district,H]=useState(''), [page,J]=useState(1), [view,V]=useState('places');
 const [notice,N]=useState(''), [ready,T]=useState(false);
 const locked=busy||Boolean(editing)||Boolean(categoryEditor);
 const fetchCatalog=()=>Promise.all([request('/admin/stats',session.token),loadCatalog(),request('/categories'),request('/options')]);
 function applyCatalog([s,p,c,o]) { S(s);P(p);C(c.categories);D(o.destinations);T(true); }
 useEffect(()=>{
  let active=true;
  fetchCatalog().then(result=>{if(active)applyCatalog(result)}).catch(e=>{if(active)E(e.message)});
  return()=>{active=false};
 },[session.token]);

 async function mutate(path,method,body) {
  if(busy)return;
  B(true);E('');N('');let saved=false;
  try {
   await request('/admin'+path,session.token,method,body);saved=true;F(null);G(null);R(null);
   applyCatalog(await fetchCatalog());await onChanged();N('Changes saved. The catalog is up to date.');
  } catch(e) { E(saved?'Changes were saved, but the catalog could not refresh. Reload this page.':e.message); }
  finally { B(false); }
 }
 function startEdit(p) {
  E('');N('');F({...p,id:p.databaseId,category_ids:categories.filter(c=>p.category.split(', ').includes(c.name)).map(c=>c.id),image_url:p.image_url||'',image_source_url:p.image_source_url||''});
 }
 function addPlace() { E('');N('');J(1);F({...blank,destination_id:destinations[0]?.id||1}); }
 function cancelEdit() { F(null);E(''); }
 function resetFilters() { Q('');K('');H('');J(1); }
 function savePlace(e) {
  e.preventDefault();
  mutate('/places'+(editing.id?'/'+editing.id:''),editing.id?'PUT':'POST',{...editing,latitude:Number(editing.latitude),longitude:Number(editing.longitude),destination_id:Number(editing.destination_id)});
 }
 const filtered=places.filter(p=>`${p.name} ${p.district}`.toLowerCase().includes(query.trim().toLowerCase())&&(!category||p.category.split(', ').includes(category))&&(!district||p.district===district));
 const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)), currentPage=Math.min(page,pageCount);
 const shown=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
 const districts=[...new Set(places.map(p=>p.district).filter(Boolean))].sort();
 const editor=editing&&<PlaceFields draft={editing} setDraft={F} categories={categories} destinations={destinations} busy={busy} error={error} onSave={savePlace} onCancel={cancelEdit}/>;
 const categoryForm=()=> <form className="adminPlaceForm" onSubmit={e=>{e.preventDefault();mutate('/categories'+(categoryEditor.id?'/'+categoryEditor.id:''),categoryEditor.id?'PUT':'POST',{name:categoryEditor.name})}}>
  <fieldset disabled={busy}><label>Category name<input autoFocus required maxLength={60} value={categoryEditor.name} onChange={e=>G({...categoryEditor,name:e.target.value})}/></label>
   {error&&<p role="alert">{error}</p>}<div className="adminCardActions"><button type="button" onClick={()=>{G(null);E('')}}>Cancel</button><button className="adminSave">{busy?'Saving…':'Save category'}</button></div>
  </fieldset>
 </form>;

 return <section className="adminCatalog">
  <div className="eyebrow">ADMINISTRATION</div><h1>Catalog management</h1><p className="adminIntro">Manage the places travelers discover.</p>
  {error&&!editing&&!categoryEditor&&!remove&&<p role="alert">{error}</p>}
  {notice&&<p role="status" className="adminNotice">{notice}</p>}
  {stats&&<div className="adminStats">{Object.entries(stats).map(([key,n])=><article key={key}><span>{key==='memberships'?'Collaborators':key}</span><strong>{n}</strong></article>)}</div>}
  <div className="adminTabs" role="tablist" aria-label="Catalog sections">{['places','categories'].map(v=><button key={v} id={'admin-tab-'+v} role="tab" aria-selected={view===v} aria-controls={'admin-'+v} disabled={locked} onClick={()=>{V(v);E('');N('')}}>{v==='places'?'Places':'Categories'} <span>{v==='places'?places.length:categories.length}</span></button>)}</div>
  {view==='places'?<div role="tabpanel" id="admin-places" aria-labelledby="admin-tab-places">
   <div className="section-line"><h2>Manage places</h2><button className="adminAdd" disabled={locked||!ready} onClick={addPlace}>+ Add place</button></div>
   <div className="exploreFilters">
    <label>Search<input aria-label="Search admin places" placeholder="Name or district" disabled={locked} value={query} onChange={e=>{Q(e.target.value);J(1)}}/></label>
    <label>Category<select disabled={locked} value={category} onChange={e=>{K(e.target.value);J(1)}}><option value="">All categories</option>{categories.map(c=><option key={c.id}>{c.name}</option>)}</select></label>
    <label>District<select disabled={locked} value={district} onChange={e=>{H(e.target.value);J(1)}}><option value="">All districts</option>{districts.map(d=><option key={d}>{d}</option>)}</select></label>
    <button disabled={locked} onClick={resetFilters}>Reset filters</button>
   </div>
   {editing&&<p className="adminEditHint">Edit this card, then save or cancel to continue browsing.</p>}
   {!ready?<p role="status">Loading places…</p>:<>
    <p className="adminResultCount">{filtered.length} places · Page {currentPage} of {pageCount}</p>
    <div className="cards scenic-guides adminCards">
     {editing&&!editing.id&&<article className="card adminPlace isEditing" aria-label="New place">{editor}</article>}
     {shown.map(p=><article className={'card adminPlace'+(editing?.id===p.databaseId?' isEditing':'')} key={p.id} aria-label={p.name}>
      <div className="photo">{p.image?<img src={p.image} alt={p.name} loading="lazy"/>:<div className="imagePlaceholder">No photo yet</div>}</div>
      {editing?.id===p.databaseId?editor:<div className="card-body">
       <small>{p.district}</small><h2>{p.name}</h2><div className="adminTags">{p.category.split(', ').filter(Boolean).map(c=><span key={c}>{c}</span>)}</div><p className="adminDescription">{p.description}</p>
       <div className="adminCardActions"><button disabled={locked} aria-label={'Edit '+p.name} onClick={()=>startEdit(p)}>Edit place</button><button className="adminDelete" disabled={locked} aria-label={'Delete '+p.name} onClick={()=>{E('');R({path:'/places/'+p.databaseId,name:p.name})}}>Delete</button></div>
      </div>}
     </article>)}
    </div>
    {!filtered.length&&!editing&&<p className="empty">No places match these filters. <button onClick={resetFilters}>Clear filters</button></p>}
    <nav className="pagination" aria-label="Admin place pages"><button disabled={locked||currentPage===1} onClick={()=>J(currentPage-1)}>Previous</button><span>{currentPage} / {pageCount}</span><button disabled={locked||currentPage===pageCount} onClick={()=>J(currentPage+1)}>Next</button></nav>
   </>}
  </div>:<div role="tabpanel" id="admin-categories" aria-labelledby="admin-tab-categories">
   <div className="section-line"><h2>Manage categories</h2><button className="adminAdd" disabled={locked||!ready} onClick={()=>{E('');G({name:''})}}>+ Add category</button></div>
   <div className="categoryManager">
    {categoryEditor&&!categoryEditor.id&&<article className="adminCategoryEditor">{categoryForm()}</article>}
    {categories.map(c=><article key={c.id} className={categoryEditor?.id===c.id?'adminCategoryEditor':''}>{categoryEditor?.id===c.id?categoryForm():<><strong>{c.name}</strong><p>{places.filter(p=>p.category.split(', ').includes(c.name)).length} places</p><div className="adminCardActions"><button disabled={locked} onClick={()=>{E('');G({...c})}}>Rename</button><button className="adminDelete" disabled={locked} onClick={()=>{E('');R({path:'/categories/'+c.id,name:c.name})}}>Delete</button></div></>}</article>)}
   </div>
  </div>}
  {remove&&<Modal title="Confirm deletion" busy={busy} onClose={()=>R(null)}><p>Delete <strong>{remove.name}</strong>?</p><p>{remove.path.startsWith('/places/')?'Items used by trips, saved places or reviews cannot be deleted.':'Reassign any places using this category before deleting it.'}</p>{error&&<p role="alert">{error}</p>}<div className="deleteDialogActions"><button disabled={busy} onClick={()=>R(null)}>Cancel</button><button className="confirmDeleteTrip" disabled={busy} onClick={()=>mutate(remove.path,'DELETE')}>Confirm delete</button></div></Modal>}
 </section>;
}
