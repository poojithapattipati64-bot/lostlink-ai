import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setTokenProvider } from './api.js';
import { fb, firebaseConfigured } from './firebase.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
const KEY = 'lostlink.token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('builtin');

  const loadMe = useCallback(async () => {
    try { setUser((await api.me()).user); } catch { setUser(null); }
  }, []);

  useEffect(() => {
    let unsub;
    (async () => {
      const cfg = await api.config().catch(() => ({ authMode: 'builtin' }));
      const useFb = cfg.authMode === 'firebase' && firebaseConfigured;
      setMode(useFb ? 'firebase' : 'builtin');
      if (useFb) {
        setTokenProvider(fb.token);
        unsub = fb.onChange(async (u) => { if (u) await loadMe(); else setUser(null); setLoading(false); });
      } else {
        setTokenProvider(async () => sessionStorage.getItem(KEY));
        if (sessionStorage.getItem(KEY)) await loadMe();
        setLoading(false);
      }
    })();
    return () => unsub?.();
  }, [loadMe]);

  const value = useMemo(() => ({
    user, loading, mode,
    async login(email, password) {
      if (mode === 'firebase') { await fb.login(email, password); return; }
      const r = await api.login({ email, password });
      sessionStorage.setItem(KEY, r.token); setUser(r.user);
    },
    async register(email, password, displayName) {
      if (mode === 'firebase') { await fb.register(email, password, displayName); await loadMe(); return; }
      const r = await api.register({ email, password, displayName });
      sessionStorage.setItem(KEY, r.token); setUser(r.user);
    },
    async logout() {
      if (mode === 'firebase') await fb.logout(); else sessionStorage.removeItem(KEY);
      setUser(null);
    },
    setUser,
  }), [user, loading, mode, loadMe]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
