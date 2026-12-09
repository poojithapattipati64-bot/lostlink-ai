import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, ErrorBox, Spinner } from '../components/ui.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { useLoad } from '../hooks.js';

export default function Matches() {
  const { data, error, loading, reload } = useLoad(() => api.matches(true));
  return (
    <div>
      <h1 className="mb-4 text-3xl font-bold">AI match results</h1>
      {loading && <Spinner label="Loading matches…" />}
      <ErrorBox message={error} onRetry={reload} />
      {data && (data.matches.length ? (
        <div className="space-y-6">
          {data.matches.map((m) => (
            <div key={m.id}>
              <MatchCard match={m} />
              <Link className="btn mt-2" to={`/matches/${m.id}`}>Open match</Link>
            </div>
          ))}
        </div>
      ) : <Empty>No matches yet. Our Matching Agent runs on every new report and will notify you when something looks right.</Empty>)}
    </div>
  );
}
