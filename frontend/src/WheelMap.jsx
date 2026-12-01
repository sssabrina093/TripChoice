import React,{useEffect,useRef,useState} from 'react';
import {Map,Marker,NavigationControl,setWorkerUrl} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(workerUrl);
export default function WheelMap({title,lat=20,lon=-28,zoom=2,pin=false}){
 const host=useRef(null),map=useRef(null),marker=useRef(null),initial=useRef({lat,lon,zoom}),[error,setError]=useState(''),[attempt,retry]=useState(0);
 useEffect(()=>{
  const p=initial.current;let m,timer;
  const apiKey=import.meta.env.VITE_STADIA_MAPS_API_KEY;

  setError('');
  try{m=new Map({container:host.current,center:[p.lon,p.lat],zoom:p.zoom,style:'https://tiles.stadiamaps.com/styles/osm_bright.json',transformRequest:url=>({url:apiKey&&url.startsWith('https://tiles.stadiamaps.com/')?url+(url.includes('?')?'&':'?')+'api_key='+encodeURIComponent(apiKey):url}),dragRotate:false,pitchWithRotate:false,cooperativeGestures:false});}
  catch{setError('Interactive maps require WebGL.');return;}
  map.current=m;m.addControl(new NavigationControl({showCompass:false}),'bottom-right');
  m.touchZoomRotate.disableRotation();
  let ready=false;
  const report=message=>{clearTimeout(timer);setError(message);};
  timer=setTimeout(()=>{if(!ready)report('Map loading is taking longer than expected.')},15000);
  m.on('error',e=>{
   const status=e.error?.status;
   if(status===429)report('Map service rate limit reached. Wait a moment before retrying.');
   else if(status===401||status===403)report('Map authorization failed. Check your Stadia domain settings.');
   else report('Some map data could not load. Your current view has been kept.');
  });
  m.on('sourcedata',e=>{if(e.sourceDataType==='content'&&e.tile){ready=true;clearTimeout(timer);}});
  m.on('idle',()=>{if(ready&&m.areTilesLoaded())setError('');});
  m.on('style.load',()=>{for(const layer of m.getStyle().layers){if(layer.type==='symbol'&&JSON.stringify(layer.layout?.['text-field']||'').includes('name'))m.setLayoutProperty(layer.id,'text-field',['coalesce',['get','name:en'],['get','name_en'],['get','name:latin'],['get','name']]);}});
  return()=>{clearTimeout(timer);marker.current?.remove();marker.current=null;m.remove();map.current=null};
 },[attempt]);
 useEffect(()=>{const m=map.current;if(!m)return;m.easeTo({center:[lon,lat],zoom,duration:450});if(pin){marker.current??=new Marker({color:'#ef6348'});marker.current.setLngLat([lon,lat]).addTo(m);}else marker.current?.remove();},[lat,lon,zoom,pin,attempt]);
 return <div className="wheelMap nativeMap" aria-label={title}><div ref={host} className="mapCanvas" />{error&&<div className="mapNotice" role="status">{error}<button onClick={()=>{const m=map.current;if(m){const c=m.getCenter();initial.current={lat:c.lat,lon:c.lng,zoom:m.getZoom()}}retry(n=>n+1)}}>Retry</button></div>}</div>
}
