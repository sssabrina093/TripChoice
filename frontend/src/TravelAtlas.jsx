import WheelMap from './WheelMap';
import React,{useState} from 'react';
export default function TravelAtlas({data}){
 const [location,L]=useState(null),[editing,edit]=useState(false);
 const visited=data.visited||[];const [message,msg]=useState('');
 return  <section className="atlas"><WheelMap title="Travel map" lat={location?.lat??20} lon={location?.lon??-28} zoom={location?11:2} pin={Boolean(location)}/><b className="atlasBadge"><span>{visited.length}<small>VISITED PLACES</small></span><strong>{visited.length ? "Travel Explorer" : "Travel Newcomer"}</strong></b><button onClick={()=>edit(!editing)}>Add visited places</button>{editing&&<form onSubmit={async e=>{e.preventDefault();let n=e.target.place.value.trim();if(n){try{msg('Finding place…');const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&accept-language=en&q='+encodeURIComponent(n));if(!r.ok)throw Error();const [hit]=await r.json();if(!hit){msg('No place found.');return}await data.addVisit(hit.name||n,hit.address?.country_code?.toUpperCase());L({lat:Number(hit.lat),lon:Number(hit.lon)});edit(false);msg('')}catch(error){msg(error.message||'Place lookup unavailable. Please try again.')}}}}><input name="place" aria-label="Visited places" required placeholder="Enter a city or place" list="visited"/><datalist id="visited">{visited.map(v=><option key={v}>{v}</option>)}</datalist><button>Locate and save</button><span role="status">{message}</span></form>}</section>;
}

