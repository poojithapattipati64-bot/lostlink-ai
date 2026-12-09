import { useState } from 'react';
import { api } from '../api.js';
import { Empty, ErrorBox, Notice, Spinner, fmtDate } from '../components/ui.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { useLoad } from '../hooks.js';

const Stat = ({ label, value }) => <div className="card text-center"><p className="text-3xl font-extrabold text-accent-400">{value}</p><p className="text-sm text-slate-300">{label}</p></div>;

export default function AdminPage() {
  const stats = useLoad(() => api.adminStats());
  const pending = useLoad(() => api.adminPending());
  const all = useLoad(() => api.items(false));
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const reloadAll = () => { stats.reload(); pending.reload(); all.reload(); };

  async function act(fn, ok) {
    setErr(''); setMsg('');
    try { await fn(); setMsg(ok); reloadAll(); } catch (e) { setErr(e.message); }
  }
  const s = stats.data;
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Admin dashboard</h1>
      <ErrorBox message={err || stats.error} /><Notice>{msg}</Notice>
      {stats.loading && <Spinner />}
      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Lost items" value={s.totalLost} /><Stat label="Found items" value={s.totalFound} /><Stat label="Potential matches" value={s.potentialMatches} />
          <Stat label="Pending verification" value={s.pendingVerification} /><Stat label="Recovered" value={s.recovered} />
        </div>
      )}
      <section aria-labelledby="ap">
        <h2 id="ap" className="mb-3 text-xl font-bold">Handovers awaiting approval ({s?.awaitingApproval ?? 0})</h2>
        {pending.loading && <Spinner />}
        {pending.data && (pending.data.matches.length ? pending.data.matches.map((m) => (
          <div key={m.id} className="mb-6">
            <MatchCard match={m} />
            <div className="mt-2 flex gap-3">
              <button className="btn" onClick={() => act(() => api.adminApprove(m.id), 'Handover approved; both parties notified.')}>Approve handover</button>
              <button className="btn-danger" onClick={() => act(() => api.adminReject(m.id), 'Match rejected.')}>Reject</button>
            </div>
          </div>
        )) : <Empty>No verified claims are waiting for approval.</Empty>)}
      </section>
      <section aria-labelledby="rp">
        <h2 id="rp" className="mb-3 text-xl font-bold">All reports</h2>
        {all.data && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">All lost and found reports</caption>
              <thead><tr className="border-b border-white/20"><th scope="col" className="p-2">Item</th><th scope="col" className="p-2">Type</th><th scope="col" className="p-2">Status</th><th scope="col" className="p-2">Moderate</th></tr></thead>
              <tbody>
                {all.data.items.map((i) => (
                  <tr key={i.id} className="border-b border-white/10">
                    <th scope="row" className="p-2 font-medium">{i.name}</th><td className="p-2">{i.type}</td><td className="p-2">{i.status}</td>
                    <td className="p-2">{i.status !== 'flagged' && i.status !== 'recovered' && (<>
                      <button className="btn-ghost mr-2" aria-label={`Flag ${i.name} as fraud`} onClick={() => act(() => api.adminFlag(i.type, i.id, 'fraud'), 'Report flagged as fraud.')}>Fraud</button>
                      <button className="btn-ghost" aria-label={`Flag ${i.name} as duplicate`} onClick={() => act(() => api.adminFlag(i.type, i.id, 'duplicate'), 'Report flagged as duplicate.')}>Duplicate</button>
                    </>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="ra">
        <h2 id="ra" className="mb-3 text-xl font-bold">Recent activity</h2>
        <ul className="card text-sm">{(s?.recentActivity || []).map((a) => <li key={a.id} className="py-1">{fmtDate(a.createdAt)} — {a.action}</li>)}</ul>
      </section>
    </div>
  );
}
