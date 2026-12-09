// Central configuration. All secrets come from environment variables.
const bool = (v) => v === '1' || v === 'true';

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 8080,
    nodeEnv: env.NODE_ENV || 'development',
    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
    useFirebase: bool(env.USE_FIREBASE), // Firestore + Storage + Auth
    firebaseStorageBucket: env.FIREBASE_STORAGE_BUCKET || '',
    adminEmails: (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    jwtSecret: env.JWT_SECRET || '',
    uploadDir: env.UPLOAD_DIR || '',
    seedDemo: bool(env.SEED_DEMO),
    demoPassword: env.DEMO_PASSWORD || '',
    matchThreshold: Number(env.MATCH_THRESHOLD) || 0.45,
    maxImageBytes: 4 * 1024 * 1024,
  };
}
