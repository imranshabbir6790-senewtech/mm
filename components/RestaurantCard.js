import { useState } from 'react';

export default function RestaurantCard({ restaurant, onEdit, onDelete, isActive, onSetActive, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ ...restaurant });
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-blue-50 rounded-xl shadow-sm p-5 w-full max-w-lg font-sans relative">
      {/* Inline editing state */}
      {!editing ? (
        <>
          {/* Top-right edit/delete and top-left set active buttons */}
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            <button onClick={() => setEditing(true)} className="bg-none border-none cursor-pointer" title="Edit">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#51a8fe" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
            </button>
            <button onClick={onDelete} className="bg-none border-none cursor-pointer" title="Delete">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d32f2f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
          {!isActive && (
            <div className="absolute top-4 left-4 z-10">
              <button onClick={onSetActive} className="bg-none border-none cursor-pointer" title="Set active">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="#ffb300" stroke="#ffb300" strokeWidth="1.5"><path d="M12 .587l3.668 7.431 8.2 1.193-5.934 5.788 1.402 8.168L12 18.896l-7.336 3.847 1.402-8.168L.132 9.211l8.2-1.193z"/></svg>
              </button>
            </div>
          )}
          {/* Header with icon + name */}
          <div className="flex items-center mb-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="#51a8fe" className="mr-2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4H9v4a2 2 0 0 1-2 2H3V9z"/></svg>
            <span className="font-semibold text-xl text-gray-800">{restaurant.name}</span>
            {isActive && <span className="ml-1.5 text-green-600 font-bold" title="Active">★ <span className="font-semibold">Active</span></span>}
          </div>
          {/* Info rows */}
          <div className="mb-1.5"><strong className="text-blue-900">Address: </strong>{restaurant.street}</div>
          <div className="mb-1.5"><strong className="text-blue-900">City: </strong>{restaurant.city}</div>
          <div className="mb-1.5"><strong className="text-blue-900">Country: </strong>{restaurant.country}</div>
        </>
      ) : (
        // Editing mode
        <>
          {/* Action buttons row */}
          <div className="flex gap-2 justify-end mb-2">
            <button onClick={async () => {
              setSaving(true);
              await fetch('/api/editRestaurant', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...draft, id: restaurant.id })
              });
              setSaving(false);
              setEditing(false);
              if (onSaved) onSaved();
            }} className="bg-none border-none cursor-pointer mr-2" title="Save"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#43b94a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="8 12 11 15 16 10"/></svg></button>
            <button onClick={() => setEditing(false)} className="bg-none border-none cursor-pointer" title="Cancel"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d32f2f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></button>
          </div>
          {/* Editable fields */}
          <div className="flex items-center mb-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="#51a8fe" className="mr-2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4H9v4a2 2 0 0 1-2 2H3V9z"/></svg>
            <input value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} className="font-semibold text-xl text-gray-800 rounded-md border border-blue-200 px-2.5 py-1 flex-1 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            {isActive && <span className="ml-1.5 text-green-600 font-bold" title="Active">★ <span className="font-semibold">Active</span></span>}
          </div>
          <div className="mb-1.5">
             <strong className="text-blue-900">Address: </strong>
             <input value={draft.street} onChange={e => setDraft(d => ({ ...d, street: e.target.value }))} className="rounded-md border border-blue-200 px-2 py-0.5 mr-2 w-3/5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" placeholder="Street" />
           </div>
           <div className="mb-1.5">
             <strong className="text-blue-900">City: </strong>
             <input value={draft.city} onChange={e => setDraft(d => ({ ...d, city: e.target.value }))} className="rounded-md border border-blue-200 px-2 py-0.5 w-3/5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" placeholder="City" />
           </div>
          <div className="mb-1.5">
            <strong className="text-blue-900">Country: </strong>
            <input value={draft.country} onChange={e => setDraft(d => ({ ...d, country: e.target.value }))} className="rounded-md border border-blue-200 px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" placeholder="Country" />
          </div>
        </>
      )}
    </div>
  );
}
