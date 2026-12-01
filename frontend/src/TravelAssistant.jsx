import React, {useEffect, useRef, useState} from 'react';
import {request} from './api';
import './assistant.css';

function itineraryContext(data, places) {
  const lookup = new Map(places.map(place => [place.id, place]));

  const context = {destination: 'Hong Kong', days: data.days.slice(0, 14).map((items, index) => ({
    day: index + 1,
    stops: items.slice(0, 5).map(item => ({place: lookup.get(item.id)?.name || 'Unknown place', time: item.time, transport: item.transport})),
  })), budgetHKD: data.budget};
  return JSON.stringify(context).slice(0, 6000);
}

function PlanPreview({proposal,session,onSaved,accountBusy,onSaving,alreadySaved}) {
  const [start,setStart]=useState(''),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState(''),[dismissed,setDismissed]=useState(false);
  const inFlight=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  async function confirm(event){
    event.preventDefault();
    if(inFlight.current||saved||accountBusy||!start)return;
    inFlight.current=true;setSaving(true);onSaving(true);setError('');
    try{
      const result=await request('/assistant/plans/'+proposal.id+'/confirm',session.token,'POST',{confirmed:true,start_date:start},{signal:AbortSignal.timeout(20000)});
      if(!alive.current)return;
      setSaved(true);onSaved({...result,proposal});
    }catch(e){if(alive.current)setError(e.name==='TimeoutError'?'Could not confirm the save status. Retry this proposal or reload My trips to check.':e.message)}
    finally{inFlight.current=false;if(alive.current){setSaving(false);onSaving(false)}}
  }
  if(saved||alreadySaved)return <p className="assistantSaved" role="status">Saved to My trips. You can edit the itinerary there.</p>;
  if(dismissed)return <button className="assistantReview" onClick={()=>setDismissed(false)}>Review proposed itinerary</button>;
  let end='';
  if(/^\d{4}-\d{2}-\d{2}$/.test(start)&&Number.isFinite(Date.parse(start))){const date=new Date(Date.parse(start)+(proposal.days.length-1)*86400000);end=date.toISOString().slice(0,10)}
  return <form className="assistantPlan" onSubmit={confirm}>
    <h3>{proposal.name}</h3>
    <p>{proposal.days.length} {proposal.days.length===1?'day':'days'} · Estimated budget: HK${proposal.budget.toLocaleString()}</p>
    {proposal.days.map((day,index)=><details key={index} open={proposal.days.length===1}><summary>Day {index+1} · {day.items.length} stops</summary><ol>{day.items.map(item=><li key={item.place_id}><strong>{item.arrival_time} · {item.name}</strong><span>{item.transport}{item.note?' · '+item.note:''}</span></li>)}</ol></details>)}
    <label>Start date<input type="date" min="1000-01-01" max="9999-12-01" required value={start} disabled={saving} onChange={e=>setStart(e.target.value)}/></label>
    {end&&<small>Ends {end}</small>}
    <p className="assistantPlanNote">Creates a new trip in your account. Your current itinerary is kept.</p>
    {error&&<p className="assistantError" role="alert">{error}</p>}
    <div className="assistantPlanActions"><button type="button" disabled={saving} onClick={()=>setDismissed(true)}>Not now</button><button className="primary" type="submit" disabled={saving||accountBusy||!start}>{saving?'Saving…':'Agree & save itinerary'}</button></div>
  </form>;
}

export default function TravelAssistant({session, data, places, onSignIn, onTripSaved, accountBusy, onSavingChange}) {
  const [open, setOpen] = useState(false), [messages, setMessages] = useState([]), [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [configured, setConfigured] = useState(null);
  const [share, setShare] = useState(false);
  const [savingPlan,setSavingPlan]=useState(false);
  const controller = useRef(null), input = useRef(null), launcher = useRef(null), log = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    request('/assistant/status', null, 'GET', undefined, {signal: abort.signal})
      .then(result => setConfigured(result.configured))
      .catch(e => {if (e.name !== 'AbortError') setError('Cannot reach the assistant. Please try reopening it.');});
    input.current?.focus();
    return () => abort.abort();
  }, [open]);
  useEffect(() => {if (log.current) log.current.scrollTop = log.current.scrollHeight;}, [messages, busy, error]);
  function close() {if(savingPlan)return;setOpen(false); launcher.current?.focus();}
  function stop() {controller.current?.abort(); controller.current = null; setBusy(false);}
  function clear() {stop(); setMessages([]); setDraft(''); setError(''); input.current?.focus();}
  async function send(event) {
    event.preventDefault();
    if (controller.current || busy || savingPlan || !session || !configured || !draft.trim()) return;
    const text = draft.trim(), turn = {role: 'user', content: text};

    let history = messages.slice(-12);
    while (history.reduce((n, m) => n + m.content.length, 0) + text.length > 16000) history = history.slice(2);
    const abort = new AbortController(); controller.current = abort;
    setBusy(true); setError(''); setMessages(current => [...current, turn]); setDraft('');
    try {
      const answer = await request('/assistant/chat', session.token, 'POST', {
        messages: [...history, turn], ...(share ? {context: itineraryContext(data, places)} : {}),
      }, {signal: abort.signal});
      if (abort.signal.aborted) return;
      setMessages(current => [...current, {role: 'assistant', content: answer.reply, truncated: answer.truncated,proposal:answer.proposal}]);
    } catch (e) {
      if (controller.current !== abort) return;
      setMessages(current => current.slice(0, -1)); setDraft(text);
      if (e.name !== 'AbortError') setError(e.message);
    } finally {
      if (controller.current === abort) {controller.current = null; setBusy(false); input.current?.focus();}
    }
  }

  function cancel() {
    const pending = messages.at(-1);
    stop();
    if (pending?.role === 'user') {setDraft(pending.content); setMessages(current => current.slice(0, -1));}
  }
  return <>
    <button ref={launcher} className="assistantLauncher" aria-expanded={open} aria-controls="travel-assistant" onClick={() => open ? close() : setOpen(true)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-10a9 9 0 0 1 18 0Z"/><path d="M7 9h8M7 13h5"/></svg>
      Travel assistant
    </button>
    {open && <aside id="travel-assistant" className="assistantPanel" aria-label="AI travel assistant" onKeyDown={event => {if (event.key === 'Escape') {event.stopPropagation(); close();}}}>
      <div className="assistantHeader"><div><h2>Travel assistant</h2><span>Powered by DeepSeek</span></div><button aria-label="Close assistant" disabled={savingPlan} onClick={close}>×</button></div>
      <div className="assistantConversation" ref={log} role="log" aria-live="polite" aria-relevant="additions text">
        {!messages.length && <div className="assistantWelcome"><h3>A little help with your trip</h3><p>Ask about places, plan a day or work out a budget. You can write in English or Chinese.</p><div className="assistantSuggestions">{['Plan a relaxed day in Hong Kong', 'Suggest places for a rainy day', 'How much should I budget for 2 days?'].map(text => <button key={text} onClick={() => {setDraft(text); input.current?.focus();}}>{text}<span aria-hidden="true">→</span></button>)}</div></div>}
        {messages.map((m, i) => <div className={'assistantMessage ' + m.role} key={i}><span>{m.role === 'user' ? 'You' : 'Travel assistant'}</span><p>{m.content}</p>{m.truncated && <small>Reply shortened. Ask a follow-up for more detail.</small>}{m.proposal&&<PlanPreview proposal={m.proposal} session={session} alreadySaved={m.savedTripId} accountBusy={accountBusy||savingPlan||busy} onSaving={value=>{setSavingPlan(value);onSavingChange(value)}} onSaved={result=>{setMessages(current=>current.map(turn=>turn.proposal?.id===result.proposal.id?{...turn,savedTripId:result.id}:turn));onTripSaved(result)}}/>}</div>)}
        {busy && <p className="assistantWaiting" role="status">Thinking about your trip…</p>}
        {error && <p className="assistantError" role="alert">{error}</p>}
        {configured === false && <p className="assistantError" role="status">The assistant is not connected yet. Please check back shortly.</p>}
      </div>
      <div className="assistantComposer">
        {!session ? <div className="assistantSignIn"><p>Sign in to chat with your travel assistant.</p><button className="primary" onClick={() => {close(); onSignIn();}}>Sign in</button></div> : <form onSubmit={send}>
          <label className="assistantShare"><input type="checkbox" checked={share} disabled={busy} onChange={e => setShare(e.target.checked)}/>Share current itinerary and budget with DeepSeek</label>
          <label className="sr-only" htmlFor="assistant-question">Your travel question</label>
          <textarea id="assistant-question" ref={input} rows={3} maxLength={2000} placeholder="Ask about your trip…" value={draft} disabled={busy} onChange={e => setDraft(e.target.value)} onKeyDown={e => {if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {e.preventDefault(); e.currentTarget.form.requestSubmit();}}}/>
          <div className="assistantActions"><button type="button" disabled={savingPlan||(!messages.length && !draft)} onClick={clear}>New chat</button>{busy ? <button type="button" onClick={cancel}>Stop</button> : <button className="primary" disabled={savingPlan||!configured || !draft.trim()} type="submit">Send →</button>}</div>
        </form>}
        <p className="assistantFootnote">Messages are sent to DeepSeek. Itineraries are saved only after you agree. Check current opening hours and prices before visiting.</p>
      </div>
    </aside>}
  </>;
}
