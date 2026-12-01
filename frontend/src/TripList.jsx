import React, { useState } from 'react';
import { dayLabel } from './TripEditor';
export default function TripList({ trips, activeId, onOpen, onEdit, onDelete, onCreate, account }) {
    const [query, setQuery] = useState('');
    const shown = trips.filter(t => t.trip.name.toLowerCase().includes(query.toLowerCase()));

    return <section className="tripManager" aria-label="Trip management">
        <div className="section-line"><div>
            <div className="eyebrow">YOUR JOURNEYS</div>
            <h1>My trips</h1><p>{account ? `${trips.length} trips · Your private travel plans` : 'Preview a sample itinerary. Sign in to create and save your own trips.'}</p></div><button className="primary" onClick={onCreate}>+ Create trip</button></div>
        {trips.length > 0 && <input aria-label="Search your trips" placeholder="Search your trips" value={query} onChange={e => setQuery(e.target.value)} />}
        <div className="tripList">{shown.map(({ trip, days, expenses }) => <article key={trip.id} className={trip.id === activeId ? 'currentTrip' : ''}>
            <small>{account ? (trip.version ? 'Saved to account' : 'Draft · save changes to sync') : 'Read-only preview'}{trip.accessRole && trip.accessRole !== 'owner' ? ` · Shared · ${trip.accessRole === 'viewer' ? 'View only' : 'Can edit'}` : ''}{trip.id === activeId ? ' · Selected' : ''}</small>
            <h2>{trip.name}</h2>
            <p>{dayLabel(trip.start, 0)} – {dayLabel(trip.start, days.length - 1)}, {trip.start.slice(0, 4)}</p>
            <p>{days.length} days · {days.reduce((n, d) => n + d.length, 0)} stops · {expenses.length} expenses</p>
            <div className="tripActions">
                <button onClick={() => onOpen(trip.id)}>Open itinerary</button>
                <button disabled={trip.accessRole === 'viewer'} onClick={() => onEdit(trip.id)}>Edit details</button>
                <button disabled={Boolean(trip.accessRole && trip.accessRole !== 'owner')} className="deleteTrip" onClick={() => onDelete(trip.id)}>Delete trip</button>
            </div>
        </article>)}</div>
        {!trips.length && <div className="empty">No trips yet. Create your first trip to start planning.</div>}
        {trips.length > 0 && !shown.length && <p>No trips match your search.</p>}
    </section>;
}
