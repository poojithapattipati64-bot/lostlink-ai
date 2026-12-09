import { useEffect, useState } from 'react';
import { api } from '../api.js';

export const Spinner = ({ label = 'Loading…' }) => (
  <div role="status" className="flex items-center gap-3 p-6 text-slate-300">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent-400 border-t-transparent" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const ErrorBox = ({ message, onRetry }) => message ? (
  <div role="alert" className="my-3 rounded-lg border border-rose-400/60 bg-rose-950/60 p-3 text-rose-100">
    {message} {onRetry && <button className="ml-2 underline" onClick={onRetry}>Retry</button>}
  </div>
) : null;

export const Notice = ({ children }) => children ? (
  <div role="status" className="my-3 rounded-lg border border-emerald-400/50 bg-emerald-950/50 p-3 text-emerald-100">{children}</div>
) : null;

export const Empty = ({ children }) => <p className="card text-slate-300">{children}</p>;

export function AuthImage({ src, alt, className = '' }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!src) return undefined;
    let revoke = '';
    api.imageBlobUrl(src).then((u) => { revoke = u; setUrl(u); }).catch(() => setUrl(''));
    return () => revoke && URL.revokeObjectURL(revoke);
  }, [src]);
  if (!src || !url) return <div className={`flex items-center justify-center rounded-lg bg-navy-800 text-4xl ${className}`} role="img" aria-label={`No photo for ${alt}`}>📦</div>;
  return <img src={url} alt={alt} className={`rounded-lg object-cover ${className}`} />;
}

export const pct = (n) => (n === null || n === undefined ? '—' : `${Math.round(n * 100)}%`);
export const fmtDate = (s) => new Date(s).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
export const STATUS_LABEL = {
  suggested: 'Suggested match', verification_in_progress: 'Verification in progress', awaiting_admin_approval: 'Awaiting admin approval',
  approved: 'Handover approved', recovered: 'Recovered', rejected: 'Rejected', open: 'Open', flagged: 'Flagged',
};
export const StatusBadge = ({ status }) => <span className="badge">{STATUS_LABEL[status] || status}</span>;

export function ScoreBar({ label, value }) {
  return (
    <div className="text-sm">
      <div className="flex justify-between"><span>{label}</span><span>{pct(value)}</span></div>
      <div className="h-2 rounded bg-navy-700" role="progressbar" aria-label={label} aria-valuenow={Math.round((value || 0) * 100)} aria-valuemin="0" aria-valuemax="100">
        <div className="h-2 rounded bg-gradient-to-r from-brand-500 to-accent-400" style={{ width: `${(value || 0) * 100}%` }} />
      </div>
    </div>
  );
}

export function ItemCard({ item, children }) {
  return (
    <article className="card flex gap-4">
      <AuthImage src={item.imageUrl} alt={item.name} className="h-24 w-24 shrink-0" />
      <div className="min-w-0 flex-1">
        <h3 className="font-bold">{item.name} <span className="badge">{item.type}</span></h3>
        <p className="text-sm text-slate-300">{item.category} · {item.locationName}</p>
        <p className="text-sm text-slate-400">{fmtDate(item.occurredAt)}</p>
        <p className="mt-1 line-clamp-2 text-sm">{item.description}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge status={item.status} />{children}</div>
      </div>
    </article>
  );
}
