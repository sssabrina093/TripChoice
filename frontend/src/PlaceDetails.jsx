import React,{useEffect,useRef} from 'react';
import Reviews from './Reviews';
import './place-details.css';

export default function PlaceDetails({place,data,toggleSave,addSelect,session,onSignIn,onBack,onChanged}){
 const title=useRef(null);
 useEffect(()=>{window.scrollTo({top:0});title.current?.focus({preventScroll:true})},[place.id]);
 const coordinates=place.latitude!=null&&place.longitude!=null&&Number.isFinite(Number(place.latitude))&&Number.isFinite(Number(place.longitude));
 const mapQuery=coordinates?`${place.latitude},${place.longitude}`:`${place.name} Hong Kong`;
 return <article className="placeDetails" aria-labelledby="place-detail-title">
  <button className="placeBack" onClick={onBack}>← Back to places</button>
  <div className="placeIntro"><div className="eyebrow">Hong Kong · {place.district||'Destination guide'}</div><h1 id="place-detail-title" tabIndex={-1} ref={title}>{place.name}</h1><p className="placeCategory">{place.category}</p></div>
  {place.image&&<figure className="placeHero"><img src={place.image} alt={place.name}/>{place.photoSource&&<figcaption><a href={place.photoSource} target="_blank" rel="noopener noreferrer">Photo source{place.credit?` · ${place.credit}`:''} ↗</a></figcaption>}</figure>}
  <div className="placeReading"><section className="placeAbout" aria-labelledby="place-about-title"><h2 id="place-about-title">About {place.name}</h2>{(place.description||'A description is not available yet.').split(/\n+/).filter(Boolean).map((text,i)=><p key={i}>{text}</p>)}</section>
   <aside className="placeFacts" aria-label="Place information"><h2>Plan your visit</h2><dl>{place.district&&<><dt>District</dt><dd>{place.district}</dd></>}{place.category&&<><dt>Category</dt><dd>{place.category}</dd></>}{coordinates&&<><dt>Location</dt><dd>{Number(place.latitude).toFixed(5)}, {Number(place.longitude).toFixed(5)}</dd></>}</dl><a className="placeMapLink" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mapQuery)} target="_blank" rel="noopener noreferrer">Open in Google Maps ↗</a><div className="placeActions"><button aria-pressed={data.saved.includes(place.id)} onClick={()=>toggleSave(place.id)}>{data.saved.includes(place.id)?'♥ Saved place':'♡ Save place'}</button>{addSelect(place)}</div></aside>
  </div>
  {place.databaseId&&<Reviews key={place.id} inline place={place} session={session} onChanged={onChanged} onSignIn={onSignIn}/>}
 </article>;
}
