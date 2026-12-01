import WheelMap from './WheelMap';
import React, { useState } from 'react';

const coords = { park: [22.2776, 114.1615], museum: [22.2935, 114.1721], avenue: [22.293, 114.1743] };
export default function MapPanel({ items, places }) {
    const [pick, set] = useState(null), id = items.some(x => x.id === pick) ? pick : items[0]?.id;
    const selected = places.find(p => p.id === id);
    const [lat, lon] = selected?.latitude != null ? [Number(selected.latitude), Number(selected.longitude)] : coords[id] || [22.286, 114.168];
    const box = [lon - .009, lat - .006, lon + .009, lat + .006].join(',');
    return <aside className="mapPanel"><h2>Itinerary map <small>Hong Kong</small></h2><WheelMap title="Map of daily stops" lat={lat} lon={lon} zoom={15} pin={Boolean(id)} /><div className="mapKeys">{items.length ? items.map((x, i) => <button key={x.id} aria-pressed={x.id === id} onClick={() => set(x.id)}>{i + 1} · {places.find(p => p.id === x.id)?.name}</button>) : 'Add a stop to your itinerary, to see its location here.'}</div></aside>
}
