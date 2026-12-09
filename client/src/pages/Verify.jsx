import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBox, Notice, Spinner } from '../components/ui.jsx';

export default function Verify() {
  const { id } = useParams();
  const [v, setV] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.startVerification(id).then((r) => { setV(r.verification); setAnswers(r.verification.questions.map(() => '')); }).catch((e) => setErr(e.message));
  }, [id]);

  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    try {
      const r = await api.submitAnswers(v.id, answers);
      setV({ ...v, ...r.verification }); setMsg(r.message);
      if (r.verification.status === 'pending') setAnswers(answers.map(() => ''));
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }

  if (!v && !err) return <Spinner label="Preparing verification questions…" />;
  const done = v && v.status !== 'pending';
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-3xl font-bold">Ownership verification</h1>
      <p className="mb-4 text-slate-300">Answer as specifically as you can. We never reveal details from the other report, and a pass is not a final confirmation: an administrator approves every handover.</p>
      <ErrorBox message={err} /><Notice>{msg && v?.status !== 'pending' ? msg : ''}</Notice>
      {msg && v?.status === 'pending' && <ErrorBox message={msg} />}
      {v && !done && (
        <form className="card" onSubmit={submit} aria-busy={busy}>
          <p className="text-sm text-slate-400">Attempt {v.attempts + 1} of 3</p>
          {v.questions.map((q, i) => (
            <div key={q.id}>
              <label htmlFor={`a${i}`}>{i + 1}. {q.text}</label>
              <input id={`a${i}`} required maxLength={500} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
            </div>
          ))}
          <button className="btn mt-6" disabled={busy}>{busy ? 'Checking…' : 'Submit answers'}</button>
        </form>
      )}
      <Link className="btn-ghost mt-4" to={`/matches/${id}`}>Back to match</Link>
    </div>
  );
}
