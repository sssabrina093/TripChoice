import React, {useEffect, useRef} from 'react';

export default function DeleteTripDialog({trip, busy, error, onCancel, onConfirm}) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return <dialog ref={dialog} className="deleteTripDialog" aria-labelledby="deleteTripTitle" aria-describedby="deleteTripDescription" aria-busy={busy}
    onCancel={event => {event.preventDefault(); if (!busy) onCancel();}}>
    <span className="deleteTripIcon" aria-hidden="true">!</span>
    <h2 id="deleteTripTitle">Delete this trip?</h2>
    <p className="deleteTripName">{trip.name}</p>
    <p id="deleteTripDescription">Its itinerary and expenses will be permanently removed. Your saved places will be kept.</p>
    {error && <p className="deleteTripError" role="alert">{error}</p>}
    <div className="deleteDialogActions">
      <button type="button" autoFocus disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className="confirmDeleteTrip" disabled={busy} onClick={onConfirm}>{busy ? 'Deleting…' : 'Delete trip'}</button>
    </div>
  </dialog>;
}
