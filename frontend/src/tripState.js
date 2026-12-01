export function emptyTrip() {
    return {
        trip: {
            id: null, name: 'New trip',
            start: new Date().toISOString().slice(0, 10)
        },
        days: [[]], budget: 0, expenses: []
    }
}
export function tripList(data, defaultTrip) {
    const current = data.trip || defaultTrip;
    return [...(current?.id ? [{
        trip: current,
        days: data.days, budget: data.budget,
        expenses: data.expenses
    }] : []),
    ...(data.trips || [])];
}
export function removeTrip(data, id, defaultTrip) {
    const remaining = tripList(data, defaultTrip).filter(item => item.trip.id !== id);
    return { ...data, ...(remaining[0] || emptyTrip()), trips: remaining.slice(1) };
}
