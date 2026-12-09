import { MemoryRepo } from './memory.js';

export async function createInfra(config) {
  if (!config.useFirebase) {
    const { LocalStorage } = await import('../storage.js');
    const os = await import('node:os');
    const path = await import('node:path');
    return {
      repo: new MemoryRepo(),
      storage: new LocalStorage(config.uploadDir || path.join(os.tmpdir(), 'lostlink-uploads')),
      verifyFirebaseToken: null,
    };
  }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getStorage } = await import('firebase-admin/storage');
  const { FirestoreRepo } = await import('./firestore.js');
  const { FirebaseStorage } = await import('../storage.js');
  initializeApp({ credential: applicationDefault(), storageBucket: config.firebaseStorageBucket || undefined });
  return {
    repo: new FirestoreRepo(),
    storage: new FirebaseStorage(getStorage().bucket()),
    verifyFirebaseToken: (t) => getAuth().verifyIdToken(t),
  };
}
