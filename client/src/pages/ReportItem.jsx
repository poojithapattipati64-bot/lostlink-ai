import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../components/ui.jsx';

const CATS = ['phone', 'wallet', 'keys', 'bag', 'clothing', 'electronics', 'jewelry', 'document', 'pet', 'other'];
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

export default function ReportItem() {
  const { type } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [err, setErr] = useState('');
  const [details, setDetails] = useState([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  if (!['lost', 'found'].includes(type)) return <Navigate to="/dashboard" replace />;
  const lost = type === 'lost';

  async function submit(e) {
    e.preventDefault(); setErr(''); setDetails([]);
    const fd = new FormData(e.currentTarget);
    fd.set('occurredAt', new Date(fd.get('occurredAt')).toISOString());
    fd.set('type', type);
    for (const k of ['lat', 'lng', 'contactPhone', 'privateDetails']) if (!fd.get(k)) fd.delete(k);
    const img = fd.get('image');
    if (img && !img.size) fd.delete('image');
    else if (img && img.size > 4 * 1024 * 1024) { setErr('Image must be under 4 MB.'); return; }
    setBusy(true);
    try {
      const r = await api.createItem(fd);
      nav(r.matchCount ? '/matches' : '/dashboard', { state: { reported: r.item.name, matchCount: r.matchCount } });
    } catch (ex) { setErr(ex.message); setDetails(ex.details || []); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-3xl font-bold">{lost ? 'Report a lost item' : 'Report a found item'}</h1>
      <form onSubmit={submit} className="card" aria-busy={busy}>
        <ErrorBox message={err} />
        {details.length > 0 && <ul className="mb-2 list-disc pl-6 text-rose-200">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
        <label htmlFor="name">Item name</label>
        <input id="name" name="name" required minLength={2} maxLength={100} placeholder="e.g. Black leather wallet" />
        <label htmlFor="category">Category</label>
        <select id="category" name="category" required defaultValue="">
          <option value="" disabled>Select a category</option>
          {CATS.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </select>
        <label htmlFor="description">Description</label>
        <textarea id="description" name="description" required minLength={10} maxLength={1000} rows={4} placeholder="Colour, brand, size, marks, stickers…" />
        <label htmlFor="image">Photo (PNG, JPEG or WebP, max 4 MB)</label>
        <input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPreview(e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : '')} />
        {preview && <img src={preview} alt="Preview of the selected upload" className="mt-2 h-32 rounded-lg object-cover" />}
        <label htmlFor="occurredAt">{lost ? 'Date and time lost' : 'Date and time found'}</label>
        <input id="occurredAt" name="occurredAt" type="datetime-local" required max={localNow()} defaultValue={localNow()} />
        <label htmlFor="locationName">{lost ? 'Where was it lost?' : 'Where was it found?'}</label>
        <input id="locationName" name="locationName" required minLength={2} maxLength={150} placeholder="e.g. Central Library, Bengaluru" />
        <fieldset className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-white/10 p-3">
          <legend className="px-1 text-sm text-slate-300">Coordinates (optional, improves matching)</legend>
          <div><label htmlFor="lat" className="mt-0">Latitude</label><input id="lat" name="lat" inputMode="decimal" pattern="-?\d+(\.\d+)?" /></div>
          <div><label htmlFor="lng" className="mt-0">Longitude</label><input id="lng" name="lng" inputMode="decimal" pattern="-?\d+(\.\d+)?" /></div>
        </fieldset>
        <label htmlFor="contactEmail">Contact email <span className="font-normal text-slate-400">(shared only after admin-approved handover)</span></label>
        <input id="contactEmail" name="contactEmail" type="email" required defaultValue={user.email} />
        <label htmlFor="contactPhone">Contact phone (optional)</label>
        <input id="contactPhone" name="contactPhone" type="tel" maxLength={30} />
        <label htmlFor="privateDetails">{lost ? 'Secret detail only you would know' : 'Hidden detail to verify the owner (e.g. contents)'} <span className="font-normal text-slate-400">(never shown to others)</span></label>
        <input id="privateDetails" name="privateDetails" maxLength={300} />
        <button className="btn mt-6 w-full" disabled={busy}>{busy ? 'Analysing with AI…' : 'Submit report'}</button>
      </form>
    </div>
  );
}
