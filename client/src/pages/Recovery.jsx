import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, ErrorBox, Spinner, fmtDate } from '../components/ui.jsx';
import { useLoad } from '../hooks.js';

const STEPS = [['approved', 'Approved by admin'], ['pickup_arranged', 'Pickup arranged'], ['recovered', 'Item recovered']];

function Stepper({ step }) {
  const idx = STEPS.findIndex(([s]) => s === step);
  return (
    <ol className="my-4 grid gap-2 sm:grid-cols-3" aria-label="Recovery progress">
      {STEPS.map(([s, label], i) => (
        <li key={s} aria-current={i === idx ? 'step' : undefined} className={`rounded-lg border p-3 text-sm ${i <= idx ? 'border-accent-400 bg-accent-500/10' : 'border-white/10'}`}>
          <span aria-hidden="true">{i <= idx ? '✅' : '⏳'}</span> {label}
        </li>
      ))}
    </ol>
  );
}

export function RecoveryList() {
  const { data, error, loading, reload } = useLoad(() => api.recovery());
  return (
    <div>
      <h1 className="mb-4 text-3xl font-bold">Recovery tracking</h1>
      {loading && <Spinner />}<ErrorBox message={error} onRetry={reload} />
      {data && (data.records.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.records.map((r) => (
            <li key={r.id} className="card"><Link className="font-semibold underline" to={`/recovery/${r.id}`}>{r.lost.name} ↔ {r.found.name}</Link><Stepper step={r.step} /></li>
          ))}
        </ul>
      ) : <Empty>Nothing to recover yet. Approved handovers appear here.</Empty>)}
    </div>
  );
}

export function RecoveryDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useLoad(() => api.recoveryOne(id), [id]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const r = data.record;
  const next = { approved: 'Mark pickup as arranged', pickup_arranged: 'Confirm I received the item' }[r.step];
  async function advance() {
    setErr(''); setBusy(true);
    try { await api.advance(id); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">Recovery: {r.lost.name}</h1>
      <Stepper step={r.step} />
      <section className="card">
        <h2 className="font-bold">Contacts</h2>
        <p className="mt-1 text-sm">Owner: {r.lost.contactEmail} {r.lost.contactPhone}<br />Finder: {r.found.contactEmail} {r.found.contactPhone}</p>
        <p className="mt-2 text-sm text-slate-300">Meet in a public place. Only the owner can confirm receipt.</p>
        <ErrorBox message={err} />
        {next && <button className="btn mt-4" onClick={advance} disabled={busy}>{busy ? 'Saving…' : next}</button>}
        {r.step === 'recovered' && <p className="mt-4 font-semibold text-emerald-300">🎉 Recovered. Thank you for using LostLink AI.</p>}
      </section>
      <section className="card mt-4"><h2 className="font-bold">History</h2><ul className="mt-2 text-sm">{r.history.map((h, i) => <li key={i}>{h.step.replaceAll('_', ' ')} · {fmtDate(h.at)}</li>)}</ul></section>
    </div>
  );
}
