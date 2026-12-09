import { useCallback, useEffect, useState } from 'react';

/** Loads async data with loading/error state and a reload function. */
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: '', loading: true });
  const run = useCallback(async () => {
    set((s) => ({ ...s, loading: true, error: '' }));
    try { set({ data: await fn(), error: '', loading: false }); }
    catch (e) { set({ data: null, error: e.message, loading: false }); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}
