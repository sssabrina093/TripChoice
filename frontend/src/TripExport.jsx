import React,{useEffect,useRef,useState} from 'react';
import Modal from './Modal';
import {request} from './api';
import {tripDocument,exportFilename} from './tripExport.js';

export default function TripExport({data,places,draft,onClose}){
 const [categories,setCategories]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const frame=useRef(null);
 useEffect(()=>{let active=true;request('/options').then(r=>{if(active)setCategories(r.expenseCategories)}).catch(()=>{if(active)setError('Category names could not be loaded. Category IDs will be included instead.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 const html=tripDocument(data,places,categories,draft);
 function download(){const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=exportFilename(data.trip.name);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function print(){try{frame.current.contentWindow.focus();frame.current.contentWindow.print()}catch{setError('Printing is unavailable here. Download the HTML file and print it from your browser.')}}
 return <Modal title="Export itinerary" onClose={onClose}><p>Includes all days and expenses for <strong>{data.trip.name}</strong>.</p><p>{draft?'This export includes your current draft. It does not save changes to your account.':'Exports the trip currently loaded on this page.'}</p><p>Choose Print / Save PDF, then select “Save as PDF” in your browser to create a PDF.</p>{error&&<p role="status">{error}</p>}<div className="exportActions"><button disabled={loading||!ready} onClick={print}>Print / Save PDF</button><button disabled={loading} onClick={download}>Download HTML</button></div>{loading?<p role="status">Preparing itinerary…</p>:<iframe className="exportPreview" ref={frame} title="Itinerary print preview" srcDoc={html} onLoad={()=>setReady(true)}/>}</Modal>;
}
