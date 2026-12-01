import React,{useState} from 'react';
import Modal from './Modal';
import {request} from './api';

export default function Profile({session,onClose,onSaved}){
 const [name,setName]=useState(session.user.displayName),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(event){
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try{const result=await request('/auth/me',session.token,'PATCH',{displayName:name});onSaved(result.user);onClose()}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <Modal title="My profile" onClose={onClose} busy={busy}><form onSubmit={submit}><label>Email<input value={session.user.email} readOnly type="email"/></label><label>Display name<input autoComplete="nickname" required maxLength={80} value={name} disabled={busy} onChange={e=>setName(e.target.value)}/></label><p>Your name appears on reviews and shared trips.</p>{error&&<p role="alert">{error}</p>}<button type="button" disabled={busy} onClick={onClose}>Cancel</button><button disabled={busy||!name.trim()||name.trim()===session.user.displayName}>{busy?'Saving…':'Save profile'}</button></form></Modal>;
}
