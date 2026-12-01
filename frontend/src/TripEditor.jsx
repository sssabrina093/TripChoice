import React, { useState } from 'react';
export const defaultTrip = { id: 'demo', name: 'Hong Kong Weekend', start: '2026-10-10' };
export function dayLabel(start, index) { const d = new Date(start + 'T12:00:00'); d.setDate(d.getDate() + index); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export default function TripEditor({ trip, count, onSave, onCancel }) {
    const [name, N] = useState(trip.name), [start, S] = useState(trip.start), [days, D] = useState(count);
    return <div className="tripEditor">
        <form onSubmit={e => { e.preventDefault(); if (name.trim()) onSave({ name: name.trim(), start }, Number(days)) }}>
            <h2>Plan your trip</h2>
            <label>Trip name<input autoFocus required maxLength={80} value={name} onChange={e => N(e.target.value)} /></label>
            <label>Start date<input type="date" required value={start} onChange={e => S(e.target.value)} /></label>
            <label>Days<input type="number" min="1" max="30" required value={days} onChange={e => D(e.target.value)} /></label>
            <p>Changing the start date keeps your stops in their day order.</p>
            <button type="button" onClick={onCancel}>Cancel</button>
            <button className="primary">Save trip</button>
        </form>
    </div>
}
