import { AuthImage, ScoreBar, StatusBadge, fmtDate, pct } from './ui.jsx';

const Side = ({ title, item }) => (
  <div>
    <h3 className="mb-2 font-bold">{title}</h3>
    <AuthImage src={item.imageUrl} alt={`${title}: ${item.name}`} className="h-40 w-full" />
    <p className="mt-2 font-semibold">{item.name}</p>
    <p className="text-sm text-slate-300">{item.description}</p>
    <dl className="mt-2 text-sm">
      <dt className="inline text-slate-400">Location: </dt><dd className="inline">{item.locationName}</dd><br />
      <dt className="inline text-slate-400">Date: </dt><dd className="inline">{fmtDate(item.occurredAt)}</dd>
    </dl>
  </div>
);

/** Side-by-side lost vs found comparison with confidence and explanation. */
export default function MatchCard({ match }) {
  const b = match.breakdown;
  return (
    <section className="card" aria-label={`Match ${match.lost.name} and ${match.found.name}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-2xl font-extrabold text-accent-400">{pct(match.score)} <span className="text-base font-normal text-slate-300">similarity</span></p>
        <StatusBadge status={match.status} />
      </div>
      <div className="grid gap-6 md:grid-cols-2"><Side title="Lost item" item={match.lost} /><Side title="Found item" item={match.found} /></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <ScoreBar label="Image" value={b.image} /><ScoreBar label="Description" value={b.description} /><ScoreBar label="Category" value={b.category} />
        <ScoreBar label="Location" value={b.location} /><ScoreBar label="Time" value={b.time} />
      </div>
      <h3 className="mt-5 font-bold">Why these may match</h3>
      <ul className="list-disc pl-6 text-sm">{match.explanation.map((e) => <li key={e}>{e}</li>)}</ul>
      <p className="mt-3 text-xs text-slate-400">{match.disclaimer}</p>
    </section>
  );
}
