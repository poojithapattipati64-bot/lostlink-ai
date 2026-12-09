import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';

const env = import.meta.env;
export const firebaseConfigured = Boolean(env.VITE_FIREBASE_API_KEY);

let auth = null;
if (firebaseConfigured) {
  auth = getAuth(initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
  }));
}

export const fb = {
  onChange: (cb) => onAuthStateChanged(auth, cb),
  login: (email, pw) => signInWithEmailAndPassword(auth, email, pw),
  async register(email, pw, name) {
    const c = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(c.user, { displayName: name });
    await c.user.getIdToken(true);
  },
  logout: () => signOut(auth),
  token: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
};
