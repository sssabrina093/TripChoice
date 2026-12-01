import Profile from './Profile';
import TravelAssistant from './TravelAssistant';
import TripExport from './TripExport.jsx';
import Explore from './Explore';
import BudgetPanel from './BudgetPanel';
import Collaboration, {Invitations} from './Collaboration';
import Admin from './Admin';
import {loadCatalog} from './catalogData';
import TripEditor, { defaultTrip, dayLabel } from './TripEditor';
import TravelAtlas from './TravelAtlas';
import Home from './Home';
import MapPanel from './MapPanel';
import TripList from './TripList';
import DeleteTripDialog from './DeleteTripDialog';
import {tripList,removeTrip} from './tripState.js';
import Account from './Account';
import PlaceDetails from './PlaceDetails';
import {request} from './api.js';
import {loadAccount,saveAccount} from './accountData.js';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { places as demoPlaces, initialState } from './data';
import './styles.css';
import './planner.css';
import './typography.css';
import './features.css';
import './editorial.css';

const storageKey = 'tripchoice-demo-v1';
function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (value && Array.isArray(value.saved) && value.days?.length > 0 && value.days.every(Array.isArray) && Array.isArray(value.expenses) && value.notes && Number.isFinite(value.budget)) return { ...value, days: value.days.map(day => day.map(stop => ({ ...stop, transport: ({ '步行': 'Walking', '公共交通': 'Public transit', '出租车': 'Taxi' })[stop.transport] || stop.transport }))), expenses: value.expenses.map(row => ({ ...row, name: ({ '住宿': 'Accommodation', '餐饮': 'Dining', '交通': 'Transport', '新支出': 'New expense' })[row.name] || row.name })), notes: { ...value.notes, ...(value.notes.museum === '雨天备选' ? { museum: 'Rainy-day option' } : {}) } };
  } catch {   }
  return structuredClone(initialState);
}

function App() {
  const [places, setPlaces] = useState(demoPlaces);
  const [profileOpen,setProfileOpen]=useState(false),[exportOpen,setExportOpen]=useState(false);
  const [assistantSaving,setAssistantSaving]=useState(false);
  const mergePlaces=useCallback(incoming=>setPlaces(current=>[...new Map([...current,...incoming].map(place=>[place.id,place])).values()]),[]);

  const [catalogError, catalogErrorTo] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    loadCatalog(controller.signal).then(setPlaces).catch(e => { if (e.name !== 'AbortError') catalogErrorTo('Database unavailable. Showing demo places.'); });
    return () => controller.abort();
  }, []);

  const [data, rawSetData] = useState(readState);
  const [session,setSession]=useState(null),[accountOpen,showAccount]=useState(false),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[accountError,setAccountError]=useState('');
  const [accountPrompt,setAccountPrompt]=useState(''),[placeDetail,setPlaceDetail]=useState(null);
  const pendingTripAction=useRef(null),placeReturn=useRef(null);
  function signInForTrip(action=null){
    pendingTripAction.current=action;setAccountPrompt('Sign in or create an account to create and save your trips.');showAccount(true);
  }
  function requireAccount(action=null){if(session)return true;signInForTrip(action);return false}
  function createTrip(){if(requireAccount('new'))editTrip('new')}
  function openAccount(){pendingTripAction.current=null;setAccountPrompt('');showAccount(true)}
  function closeAccount(){pendingTripAction.current=null;setAccountPrompt('');showAccount(false)}
  function navigate(nextPage){setPlaceDetail(null);setPage(nextPage)}
  function openPlace(place){placeReturn.current={focus:document.activeElement,scroll:window.scrollY};setPlaceDetail(place)}
  function closePlace(){setPlaceDetail(null);requestAnimationFrame(()=>{window.scrollTo({top:placeReturn.current?.scroll||0});placeReturn.current?.focus?.focus({preventScroll:true})})}
  function setData(value){rawSetData(value);if(session)setDirty(true)}
  useEffect(()=>{
    let token;try{token=sessionStorage.getItem('tripchoice-session')}catch{}
    if(!token)return;
    let active=true;setBusy(true);
    request('/auth/me',token).then(result=>{if(active)return login({...result,token})}).catch(e=>{if(active)setAccountError('Could not restore session. Please sign in again. '+e.message)}).finally(()=>{if(active)setBusy(false)});
    return()=>{active=false};
  },[]);
  async function addVisit(name,countryCode){
    if(!session){setData(prev=>({...prev,visited:[...new Set([...(prev.visited||[]),name])]}));return}
    await request('/visited',session.token,'POST',{name,countryCode});
    const result=await request('/visited',session.token);
    rawSetData(prev=>({...prev,visited:result.destinations.map(d=>d.name)}));
    setNotice('Visited place saved to your account.');
  }
  async function login(result){
    const nextPlaces=await loadCatalog();
    const next=await loadAccount(result.token,nextPlaces);
    const resumeCreation=pendingTripAction.current==='new';pendingTripAction.current=null;
    try{sessionStorage.setItem("tripchoice-session",result.token)}catch{};setPlaces(nextPlaces);setSession(result);rawSetData(next);setDirty(false);showAccount(false);setAccountPrompt('');setDay(0);editTrip(resumeCreation?'new':null);setAccountError('');catalogErrorTo('');
    if(resumeCreation){navigate('My trips');setTab('Itinerary')}
  }
  async function persist(){
    if(!requireAccount())return;
    if(busy)return;setBusy(true);setAccountError('');
    try{await saveAccount(session.token,structuredClone(data),places,next=>rawSetData(structuredClone(next)));setDirty(false);setNotice('Trips and saved places saved to your account.');}
    catch(e){setAccountError(e.message+' Your unsaved edits are still here.');}finally{setBusy(false)}
  }
  async function reloadAccount(){
    if(dirty&&!window.confirm('Discard unsaved changes and reload your account?'))return;
    setBusy(true);setAccountError('');try{rawSetData(await loadAccount(session.token,places));setDirty(false);setDay(0);editTrip(null)}catch(e){setAccountError(e.message)}finally{setBusy(false)}
  }
  async function logout(){
    if(dirty&&!window.confirm('Sign out and discard unsaved account changes?'))return;
    setBusy(true);try{await request('/auth/logout',session.token,'POST')}catch{ }finally{try{sessionStorage.removeItem("tripchoice-session")}catch{};setSession(null);navigate('Home');pendingTripAction.current=null;setAccountPrompt('');rawSetData(readState());setDirty(false);setDay(0);editTrip(null);setAccountError('');setBusy(false)}
  }
  useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty]);

  const [editingTrip, editTrip] = useState(null);

  const trip = data.trip || defaultTrip;
  const readOnly=!session||trip.accessRole==='viewer';
  const [catalogRevision,setCatalogRevision]=useState(0);
  async function refreshCatalog(){setPlaces(await loadCatalog());setCatalogRevision(n=>n+1)}
  function assistantTripSaved({id,version,start_date,proposal}){
    const snapshot={trip:{id:String(id),version,name:proposal.name,start:start_date,destinationId:proposal.destination_id,accessRole:'owner'},
      days:proposal.days.map(day=>day.items.map(item=>({id:places.find(p=>p.databaseId===item.place_id)?.id||'db-'+item.place_id,time:item.arrival_time,transport:item.transport,note:item.note}))),budget:proposal.budget,expenses:[]};
    rawSetData(previous=>({...previous,...snapshot,trips:tripList(previous,defaultTrip).filter(t=>t.trip.id!==String(id))}));
    setDay(0);setDragged(null);editTrip(null);navigate('My trips');setTab('Itinerary');setNotice('AI itinerary saved to your account.');
  }
  
  function saveTrip(meta, count) {
    if(!requireAccount('new')||readOnly&&editingTrip==='edit')return;
    if (editingTrip === 'edit' && count < data.days.length && data.days.slice(count).some(d => d.length)) { setNotice('Remove stops from the last days before shortening this trip.'); return; }
    setData(prev => {
      const creating = editingTrip === 'new';
      const archive = creating && trip.id ? [...(prev.trips || []), { trip: prev.trip || defaultTrip, days: prev.days, budget: prev.budget, expenses: prev.expenses }] : (prev.trips || []);
      return { ...prev, trips: archive, trip: { ...(creating?{}:trip), ...meta, id: creating ? crypto.randomUUID() : trip.id }, days: Array.from({ length: count }, (_, i) => creating ? [] : prev.days[i] || []), budget: creating ? 0 : prev.budget, expenses: creating ? [] : prev.expenses };
    }); setDay(0); editTrip(null); navigate('My trips');
  }
  function switchTrip(id) { rawSetData(prev => {const list=tripList(prev,defaultTrip),selected=list.find(t=>t.trip.id===id);return selected?{...prev,...selected,trips:list.filter(t=>t.trip.id!==id)}:prev});setDay(0);setDragged(null); }
  function openTrip(id,editing=false){if(editing&&!requireAccount())return;switchTrip(id);if(editing)editTrip('edit');else requestAnimationFrame(()=>document.querySelector('.tripSummary')?.scrollIntoView({behavior:'smooth',block:'start'}))}
  const [pendingDelete,setPendingDelete]=useState(null),[deleteError,setDeleteError]=useState('');
  async function deleteTrip(id){
    if(!requireAccount())return;
    const selected=tripList(data,defaultTrip).find(t=>t.trip.id===id);
    if(!selected||busy||selected.trip.accessRole&&selected.trip.accessRole!=='owner')return;
    setBusy(true);setAccountError('');setDeleteError('');
    try{
      if(session&&selected.trip.version)await request('/trips/'+id,session.token,'DELETE',{version:selected.trip.version});
      rawSetData(prev=>removeTrip(prev,id,defaultTrip));setDay(0);setDragged(null);editTrip(null);setPendingDelete(null);setNotice('Trip deleted.');
    }catch(e){setDeleteError(e.message+' Your trip has not been deleted.');}finally{setBusy(false)}
  }
  const [page, setPage] = useState('Home');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [day, setDay] = useState(0);
  const [tab, setTab] = useState('Itinerary');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [dragged, setDragged] = useState(null);
  useEffect(() => { if(session)return;try { localStorage.setItem(storageKey, JSON.stringify(data)); setStorageError(false); } catch { setStorageError(true); } }, [data,session]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3000); return () => clearTimeout(timer); }, [notice]);
  const toggleSave = id => setData(prev => ({ ...prev, saved: prev.saved.includes(id) ? prev.saved.filter(item => item !== id) : [...prev.saved, id] }));
  function addToDay(id, target) {
    if(!requireAccount()||readOnly)return;
    if (data.days[target].some(item => item.id === id)) { setNotice('This place is already on the itinerary for that day'); return; }
    setData(prev => ({ ...prev, days: prev.days.map((items, index) => index === target ? [...items, { id, time: '14:00', transport: 'Walking' }] : items) }));
    setNotice(`Added to day ${target + 1} `);
  }
  function updateDay(items) { if(!requireAccount()||readOnly)return;setData(prev => ({ ...prev, days: prev.days.map((list, i) => i === day ? items : list) })); }
  function move(from, to) { if (to < 0 || to >= data.days[day].length || from === null) return; const items = [...data.days[day]]; const [item] = items.splice(from, 1); items.splice(to, 0, item); updateDay(items); }
  const addSelect = place => !session ? <button onClick={()=>signInForTrip()}>Sign in to add to itinerary</button> : readOnly ? <span>View-only trip · select an editable trip to add places.</span> : !trip.id ? <button onClick={createTrip}>Create a trip first</button> : <select aria-label={`Add ${place.name} to itinerary`} value="" onChange={event => addToDay(place.id, Number(event.target.value))}><option value="" disabled>+ Add to itinerary</option>{data.days.map((_, i) => <option key={i} value={i}>Day {i + 1} · {dayLabel(trip.start, i)}</option>)}</select>;
  return <>
    {profileOpen&&session&&<Profile session={session} onClose={()=>setProfileOpen(false)} onSaved={user=>{setSession(prev=>({...prev,user}));setNotice("Profile saved.")}}/>}{exportOpen&&<TripExport data={{...data,trip}} places={places} draft={!session||dirty||!trip.version} onClose={()=>setExportOpen(false)}/>}
    {accountOpen&&<Account onLogin={login} onClose={closeAccount} message={accountPrompt}/>}
    <div inert={busy||assistantSaving?true:undefined}>
    <header className="plannerHead"><b>TripChoice</b><nav aria-label="Main navigation">{['Home', 'Explore', 'My trips', 'Saved',...(session?.user.isAdmin?['Admin']:[])].map(n => <button key={n} className={page === n ? 'active' : ''} onClick={() => navigate(n)}>{n}</button>)}</nav><input className="headSearch" aria-label="Search places" placeholder="⌕　Search destinations" value={query} onChange={e => { setQuery(e.target.value); setCategory("All"); navigate("Explore") }} /><button className="accountEntry" onClick={()=>session?logout():openAccount()}>{session?"Sign out":"Sign in / Register"}</button></header>
    {session&&<section className="accountBar"><span>Signed in as {session.user.displayName}</span><button onClick={()=>setProfileOpen(true)}>My profile</button><span>{dirty?"Unsaved changes":"Account loaded"}</span><button disabled={!dirty} onClick={persist}>Save changes</button><button onClick={reloadAccount}>Reload</button><small>Visited places save automatically.</small></section>}{accountError&&<p role="alert">{accountError}</p>}
    <main>{catalogError && <p role="status">{catalogError}</p>}{editingTrip && session && <TripEditor trip={editingTrip === 'new' ? { name: '', start: new Date().toLocaleDateString('en-CA') } : trip} count={editingTrip === 'new' ? 2 : data.days.length} onSave={saveTrip} onCancel={() => editTrip(null)} />}<div hidden={Boolean(placeDetail)}>{page === "Home" && <Home places={places} createTrip={createTrip} go={navigate} onOpenPlace={openPlace} search={n => { setQuery(n); setCategory("All"); navigate("Explore") }} data={{ ...data, addVisit }} />}
      {page === 'Explore' && <Explore query={query} setQuery={setQuery} data={data} toggleSave={toggleSave} addSelect={addSelect} session={session} onSignIn={openAccount} onPlaces={mergePlaces} onOpenPlace={openPlace} revision={catalogRevision}/>}
      {page === 'Admin' && session?.user.isAdmin && <Admin session={session} onChanged={refreshCatalog}/>}
      {page === 'Saved' && <><div className="eyebrow">For your next trip</div><h1>Places to go</h1><p className="subtitle">{data.saved.length}  saved places, ready for your next trip.</p><div className="saved-list">{places.filter(place => data.saved.includes(place.id)).map(place => <article className="saved-row" key={place.id}><img data-scene={place.id} src={place.image} alt={place.name + " view"} /><div><span className="muted">{place.district} · {place.category}</span><h2><button className="placeTitleLink" onClick={()=>openPlace(place)}>{place.name}</button></h2><input className="inline-note" aria-label={`${place.name} notes`} placeholder="Add a note…" value={data.notes[place.id] || ''} onChange={event => setData({ ...data, notes: { ...data.notes, [place.id]: event.target.value } })} /></div>{addSelect(place)}<button className="text-button" onClick={() => toggleSave(place.id)} aria-label={`Unsave ${place.name}`}>Remove</button></article>)}</div>{!data.saved.length && <div className="empty">No saved places yet.<button onClick={() => navigate('Explore')}>Explore places</button></div>}</>}
      {page === 'My trips' && <><Invitations session={session} dirty={dirty} onAccepted={reloadAccount}/><TripList trips={tripList(data,defaultTrip)} activeId={trip.id} onOpen={id=>openTrip(id)} onEdit={id=>openTrip(id,true)} onDelete={id=>{if(!requireAccount())return;setDeleteError('');setPendingDelete(tripList(data,defaultTrip).find(t=>t.trip.id===id)?.trip||null)}} onCreate={createTrip} account={Boolean(session)}/>{trip.id&&<><Collaboration key={trip.id} trip={trip} session={session}/><TravelAtlas data={{ ...data, addVisit }} /><div className="tripSummary"><h1>{trip.name}</h1><span>{dayLabel(trip.start, 0)} – {dayLabel(trip.start, data.days.length - 1)} · {data.days.length} days</span><button onClick={()=>{if(requireAccount())setExportOpen(true)}}>Export / Print</button><button disabled={readOnly} onClick={() => editTrip('edit')}>Edit trip</button><button onClick={createTrip}>+ New trip</button>{data.trips?.length > 0 && <select aria-label="Switch trip" value="" onChange={e => switchTrip(e.target.value)}><option disabled value="">Switch trip</option>{data.trips.map(t => <option key={t.trip.id} value={t.trip.id}>{t.trip.name}</option>)}</select>}</div><div className="tabs">{['Itinerary', 'Budget'].map(name => <button className={tab === name ? 'active' : ''} onClick={() => setTab(name)} key={name}>{name}</button>)}</div>
        {tab === 'Itinerary' ? <><div className="filters day-tabs">{data.days.map((_, index) => <button key={index} className={day === index ? 'selected' : ''} onClick={() => { setDay(index); setDragged(null); }}>Day {index + 1}   · {dayLabel(trip.start, index)}</button>)}</div><div className="trip-layout"><section aria-label="Daily itinerary"><fieldset className="itineraryFields" disabled={readOnly}>{data.days[day].map((item, index) => { const place = places.find(p => p.id === item.id); if (!place) return null; return <article className="itinerary" key={item.id} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); move(dragged, index); setDragged(null); }}><div className="itinerary-top"><button className="drag" draggable onDragStart={() => setDragged(index)} onDragEnd={() => setDragged(null)} aria-label={`Drag ${place.name} to reorder`}>⠿</button><span className="number">{index + 1}</span><h2>{place.name}</h2><input type="time" aria-label={`${place.name} arrival time`} value={item.time} onChange={event => updateDay(data.days[day].map((entry, i) => i === index ? { ...entry, time: event.target.value } : entry))} /></div><div className="itinerary-bottom"><select aria-label={`${place.name} transport mode`} value={item.transport} onChange={event => updateDay(data.days[day].map((entry, i) => i === index ? { ...entry, transport: event.target.value } : entry))}>{['Walking', 'Public transit', 'Taxi'].map(mode => <option key={mode}>{mode}</option>)}</select><div><button disabled={index === 0} aria-label={`Move up ${place.name}`} onClick={() => move(index, index - 1)}>↑</button><button disabled={index === data.days[day].length - 1} aria-label={`Move down ${place.name}`} onClick={() => move(index, index + 1)}>↓</button><button aria-label={`Remove from itinerary: ${place.name}`} onClick={() => updateDay(data.days[day].filter((_, i) => i !== index))}>Remove</button></div></div></article>; })}{!data.days[day].length && <div className="empty">Your day is open, add a place to get started.</div>}<select className="add-place" aria-label="Add a place to this day" value="" onChange={e => addToDay(e.target.value, day)}><option disabled value="">+ Add a place to this day</option>{places.map(p => <option key={p.id} value={p.id} disabled={data.days[day].some(i => i.id === p.id)}>{p.name}</option>)}</select></fieldset></section><MapPanel places={places} items={data.days[day]} /></div></> : <BudgetPanel key={trip.id} data={{...data,trip}} setData={setData} session={session} dirty={dirty} readOnly={readOnly}/>}
      </>}</>}
      </div>{placeDetail&&<PlaceDetails place={places.find(p=>p.id===placeDetail.id)||placeDetail} data={data} toggleSave={toggleSave} addSelect={addSelect} session={session} onSignIn={openAccount} onBack={closePlace} onChanged={refreshCatalog}/>}
      {storageError && <p role="alert">Your browser could not save these changes, they may be lost on refresh.</p>}
    </main><footer><details><summary>Photo credits</summary>{places.map(p => <p key={p.id}><a href={p.photoSource}>{p.name} · {p.credit}</a></p>)}</details><span className="brand small">TripChoice<span>•</span></span><span>{session?"Account mode · Save changes to sync":"Browsing as a guest · Sign in to plan trips"}</span></footer>{notice && <div className="toast" role="status">{notice}</div>}
    </div><TravelAssistant key={session?.user.id || 'guest'} session={session} data={{...data,trip}} places={places} onSignIn={openAccount} onTripSaved={assistantTripSaved} accountBusy={busy} onSavingChange={setAssistantSaving}/>{pendingDelete&&<DeleteTripDialog trip={pendingDelete} busy={busy} error={deleteError} onCancel={()=>setPendingDelete(null)} onConfirm={()=>deleteTrip(pendingDelete.id)}/>}{busy&&!pendingDelete&&<div className="toast" role="status">Saving / loading account…</div>}
  </>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);



 

