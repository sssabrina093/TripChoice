import TravelAtlas from './TravelAtlas';
import React, { useState } from 'react';

import './home.css';
export default function Home({ go, search, data, createTrip, places, onOpenPlace }) {
    const [where, setWhere] = useState(''), [start, S] = useState(''), [end, E] = useState(''), [guests, G] = useState(2);
    const [diningArea,setDiningArea]=useState('Hong Kong'),[cuisine,setCuisine]=useState(''),[price,setPrice]=useState(''),[food,setFood]=useState('');
    const cover = places.find(p => p.id === 'avenue') || places[0];
    return <div className="home">
        <section className="editorialHero">
            <div className="heroCopy">
                <span className="heroKicker">A HONG KONG TRAVEL PLANNER</span>
                <h1>A few days<br/>in Hong Kong.</h1>
                <p>Find places to visit, put your days in order and keep track of your budget. Your next trip starts here.</p>
                <div className="heroActions"><button onClick={createTrip}>Plan a trip <span aria-hidden="true">→</span></button><button onClick={()=>go('Explore')}>Explore places</button></div>
            </div>
            {cover?.image && <figure className="heroPhoto"><img src={cover.image} alt={cover.name}/><figcaption>{cover.name}<span>Hong Kong</span></figcaption></figure>}
        </section>
        <section className="editorialIntro"><div><span>PLACES TO START</span><h2>Around the city</h2></div><p>Waterfront walks, local museums and a little green space. Save a few favourites for your itinerary.</p></section>
        <section className="editorialPlaces" aria-label="Featured places">{places.slice(0,3).map(p=><button key={p.id} onClick={()=>onOpenPlace(p)}><img src={p.image} alt={p.name} loading="lazy"/><div><small>{p.category}</small><h3>{p.name}</h3><p>{p.description}</p><span>View place →</span></div></button>)}</section>
        <section className="recent"><div className="rowTitle"><h2>Your next trip</h2><button onClick={createTrip}>+ Plan a trip</button></div>{data.trip?.id===null?<p>No trips yet. Choose a few places and start planning.</p>:<p>{data.trip?.name || "Hong Kong Weekend"} · {data.days.length} days　<button onClick={() => go('My trips')}>Continue planning →</button></p>}</section>
        <section id="stay"><h3>Need a place to stay?</h3><form onSubmit={e => { e.preventDefault(); window.open('https://www.google.com/travel/hotels?q=' + encodeURIComponent([where, 'hotels', start, end, guests + ' guests'].filter(Boolean).join(' ')), '_blank', 'noopener') }}><label>Where<input required placeholder="Search destinations" value={where} onChange={e => setWhere(e.target.value)} /></label><label>Check-in<input type="date" value={start} onChange={e => { S(e.target.value); if (end < e.target.value) E('') }} /></label><label>Check-out<input type="date" min={start} value={end} onChange={e => E(e.target.value)} /></label><label>Travelers<input type="number" min="1" max="30" required value={guests} onChange={e => G(e.target.value)} /></label><button>Search</button></form><span className="building" aria-hidden="true">▥</span></section>
        <section id="dining" aria-labelledby="dining-title"><h3 id="dining-title">Find a place to eat</h3><form action="https://www.google.com/maps/search/" method="get" target="_blank" rel="noopener noreferrer">
            <input type="hidden" name="api" value="1"/><input type="hidden" name="query" value={[cuisine,'restaurants in',diningArea.trim(),food.trim(),price].filter(Boolean).join(' ')}/>
            <label>Area<input required maxLength={120} placeholder="City or neighbourhood" value={diningArea} onChange={e=>setDiningArea(e.target.value)} onBlur={()=>setDiningArea(value=>value.trim())}/></label>
            <label>Cuisine<select value={cuisine} onChange={e=>setCuisine(e.target.value)}><option value="">Any cuisine</option>{['Cantonese','Dim sum','Chinese','Japanese','Korean','Thai','Italian','Vegetarian'].map(name=><option key={name}>{name}</option>)}</select></label>
            <label>Price preference<select value={price} onChange={e=>setPrice(e.target.value)}><option value="">Any price</option><option value="budget friendly">Budget friendly</option><option value="mid range">Mid-range</option><option value="fine dining">Fine dining</option></select></label>
            <label>Restaurant or dish<input maxLength={120} placeholder="Optional keyword" value={food} onChange={e=>setFood(e.target.value)}/></label>
            <button type="submit">Search restaurants <span aria-hidden="true">↗</span></button>
        </form><p className="diningHint">Opens Google Maps in a new tab. Check menus, prices and availability with the restaurant.</p></section>
        <TravelAtlas data={data} />
        <section className="twins">{[['My trips', data.trip?.id===null?'No trips yet':data.trip?.name || 'Hong Kong Weekend', 'My trips'], ['My saved places', data.saved.length + '  saved places', 'Saved']].map(([a, b, c]) => <article key={a}><h3>{a}</h3><button onClick={() => go(c)}>View →</button><p>{b}</p></article>)}</section>
        <section className="discover"><h2>Explore</h2><h3>Popular destinations</h3><div>{places.map(p => <button key={p.id} onClick={() => onOpenPlace(p)}><img src={p.image} alt={p.name} /><strong>{p.name}</strong><p>{p.description}</p></button>)}</div></section>
        <section className="homeFoot">{[['TripChoice', 'Trip planning'], ['My trips', 'Itinerary and budget'], ['Travel guides', 'Explore places'], ['Travel map', 'Stadia Maps']].map(([a, b], i) => <div key={a}><b>{a}</b><p><button onClick={() => i === 3 ? document.querySelector('.atlas').scrollIntoView() : go(i === 2 ? 'Explore' : 'My trips')}>{b}</button></p></div>)}</section></div>
}


