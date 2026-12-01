import React, {useState} from 'react';
import {request} from './api.js';
export {request} from './api.js';

export default function Account({onLogin,onClose,message=''}) {
  const [register,setRegister]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();setBusy(true);setError('');
    const values=Object.fromEntries(new FormData(event.currentTarget));
    try {const result=await request('/auth/'+(register?'register':'login'),null,'POST',values);await onLogin(result);}
    catch(e){setError(e.message)} finally{setBusy(false)}
  }
  return <div className="tripEditor" role="dialog" aria-modal="true" aria-label="Account"><form onSubmit={submit}>
    <h2>{register?'Create your account':'Welcome back'}</h2>
    {message&&<p role="status">{message}</p>}
    <fieldset disabled={busy} style={{border:0,padding:0}}>
      {register&&<label>Name<input name="displayName" required maxLength={80} autoComplete="name"/></label>}
      <label>Email<input name="email" type="email" required autoComplete="email"/></label>
      <label>Password<input name="password" type="password" required minLength={10} maxLength={128} autoComplete={register?'new-password':'current-password'}/></label>
      <p>Use at least 10 characters for your password.</p>
      {error&&<p role="alert">{error}</p>}
      <button type="button" onClick={onClose}>Cancel</button><button className="primary">{busy?'Please wait…':register?'Create account':'Sign in'}</button>
      <button type="button" onClick={()=>{setRegister(!register);setError('')}}>{register?'Already have an account? Sign in':'New here? Create an account'}</button>
    </fieldset>
  </form></div>;
}
