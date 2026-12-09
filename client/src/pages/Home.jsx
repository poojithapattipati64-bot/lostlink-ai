import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const steps = [
  ['📝', 'Report', 'Describe what you lost or found and add a photo.'],
  ['🔍', 'AI analyses', 'Gemini reads the photo and text to extract colour, brand and features.'],
  ['🤝', 'Smart match', 'Images, descriptions, category, place and time are scored together.'],
  ['🛡️', 'Verify', 'Answer questions only the real owner could answer.'],
  ['✅', 'Recover', 'An administrator approves, then you arrange a safe handover.'],
];

export default function Home() {
  const { user } = useAuth();
  return (
    <div>
      <section className="py-12 text-center">
        <h1 className="bg-gradient-to-r from-violet-300 via-white to-cyan-300 bg-clip-text text-4xl font-extrabold text-transparent md:text-6xl">Find what you lost.<br />Return what you found.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-300">LostLink AI is an agentic lost &amp; found detective. Six specialised AI agents match reports, verify ownership and guide recovery, so the right item reaches the right person.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link className="btn" to={user ? '/report/lost' : '/register'}>I lost something</Link>
          <Link className="btn-ghost" to={user ? '/report/found' : '/register'}>I found something</Link>
        </div>
      </section>
      <section aria-labelledby="how" className="mt-6">
        <h2 id="how" className="mb-4 text-center text-2xl font-bold">How it works</h2>
        <ol className="grid gap-4 md:grid-cols-5">
          {steps.map(([icon, title, text], i) => (
            <li key={title} className="card text-center" style={{ animationDelay: `${i * 80}ms` }}>
              <div className="text-3xl" aria-hidden="true">{icon}</div>
              <h3 className="mt-2 font-bold">{i + 1}. {title}</h3>
              <p className="mt-1 text-sm text-slate-300">{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <p className="mt-10 text-center text-sm text-slate-400">AI results are suggestions, never confirmed ownership. Private details stay private until an administrator approves a handover.</p>
    </div>
  );
}
