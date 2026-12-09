import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Spinner } from '../components/ui.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { useLoad } from '../hooks.js';

export default function MatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.match(id), [id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const m = data.match;
  const isClaimant = m.lost.isMine;
  const canVerify = isClaimant && ['suggested', 'verification_in_progress'].includes(m.status) && m.verification?.status !== 'failed';
  const approved = ['approved', 'recovered'].includes(m.status);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Match details</h1>
      <MatchCard match={m} />
      <section className="card" aria-live="polite">
        <h2 className="mb-2 text-xl font-bold">Status</h2>
        {m.status === 'suggested' && isClaimant && <p>Verify that this is your item by answering a few questions.</p>}
        {m.status === 'suggested' && !isClaimant && <p>Waiting for the possible owner to verify.</p>}
        {m.status === 'verification_in_progress' && <p>Verification in progress{m.verification ? ` (attempt ${m.verification.attempts} of 3)` : ''}.</p>}
        {m.status === 'awaiting_admin_approval' && <p>Answers were consistent with the report. An administrator must approve before contact details are shared. This is not yet confirmed ownership.</p>}
        {approved && (<>
          <p>Handover approved. Contact details:</p>
          <p className="mt-1 text-sm">Owner: {m.lost.contactEmail} {m.lost.contactPhone}<br />Finder: {m.found.contactEmail} {m.found.contactPhone}</p>
        </>)}
        {m.status === 'rejected' && <p>This match was rejected or failed verification.</p>}
        <div className="mt-4 flex gap-3">
          {canVerify && <Link className="btn" to={`/matches/${m.id}/verify`}>{m.verification ? 'Continue verification' : 'Verify ownership'}</Link>}
          {approved && <Link className="btn-ghost" to="/recovery">Track recovery</Link>}
          {user.role === 'admin' && m.status === 'awaiting_admin_approval' && <Link className="btn-ghost" to="/admin">Review in admin</Link>}
        </div>
      </section>
    </div>
  );
}
