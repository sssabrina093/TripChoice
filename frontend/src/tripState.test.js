import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripList, removeTrip } from './tripState.js';
const journey = id =>
({
    trip: { id, name: id, start: '2026-12-01' },
    days: [[{ id: 'museum' }]], budget: 100,
    expenses: [{ name: 'Lunch', actual: 20 }]
});
const state = () => ({ ...journey('first'), trips: [journey('second')], saved: ['museum'], notes: { museum: 'Keep' }, visited: ['Hong Kong'] });
test('deleting inactive trip preserves current itinerary and personal data', () => {
    const source = state(), result = removeTrip(source, 'second');
    assert.equal(result.trip.id, 'first');
    assert.deepEqual(result.days, source.days);
    assert.deepEqual(result.trips, []);
    assert.deepEqual(result.saved, source.saved);
    assert.deepEqual(result.notes, source.notes);
    assert.deepEqual(result.visited, source.visited);
    assert.equal(source.trips.length, 1);
});
test('deleting current trip selects remaining trip without duplicating it', () => {
    const result = removeTrip(state(), 'first');
    assert.equal(result.trip.id, 'second');
    assert.equal(tripList(result).length, 1);
});
test('deleting last trip leaves a reloadable empty state and preserves favorites', () => {
    const result = removeTrip(removeTrip(state(), 'first'), 'second');
    assert.equal(result.trip.id, null);
    assert.deepEqual(result.days, [[]]);
    assert.equal(result.budget, 0);
    assert.deepEqual(result.expenses, []);
    assert.equal(tripList(JSON.parse(JSON.stringify(result)),
        journey('demo').trip).length, 0);
    assert.deepEqual(result.saved, ['museum']);
});
