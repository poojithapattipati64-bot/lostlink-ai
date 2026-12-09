# 🔗 LostLink AI — Intelligent Lost & Found Detective
PromptWars × NIAT Aurora · *AI-powered Lost & Found with an agentic workflow*

React + Tailwind · Node/Express · Firebase (Auth, Firestore, Storage) · Google Gemini · Cloud Run

## How it works — six agents
| Agent | Job |
|---|---|
| **Report** | validates input, blocks duplicate reports, stores the item |
| **Image Analysis** | Gemini vision + text → category, colour, brand, features (heuristic fallback offline) |
| **Matching** | scores image, description, category, location (haversine), time; explains each match |
| **Notification** | in-app notifications for matches, verification, approval, recovery |
| **Verification** | Gemini writes ownership questions that never reveal answers; judges the answers (max 3 attempts) |
| **Recovery** | after **administrator approval**, reveals contacts and tracks approved → pickup arranged → recovered |

AI output is always a *suggestion*: a passed verification is labelled "likely owner", never confirmed, and nothing is handed over without admin approval. Private details and contact info are redacted from claimants until approval.

## Quick start (local, no cloud accounts needed)
    cp .env.example server/.env   # optional
    cd client && npm ci && npm run build && cd ..
    cd server && npm ci
    SEED_DEMO=1 DEMO_PASSWORD='Demo@12345' ADMIN_EMAILS=admin@lostlink.demo npm start
    # open http://localhost:8080

Demo logins (password = your DEMO_PASSWORD): `admin@lostlink.demo`, `asha@lostlink.demo`, `ravi@lostlink.demo`.
Seeded data contains one lost/found wallet pair that matches (~86%).
Add `GEMINI_API_KEY` to turn on Gemini; without it the fallback matcher/verifier is used.
Dev with hot reload: `npm run dev` in `server/` and `client/` (Vite proxies `/api`).

## Tests
    cd server && npm test      # 22 unit + integration tests (node:test, in-memory)

Covers scoring, fallback AI, JWT/password helpers, image magic-byte validation, auth/authorisation, duplicate blocking,
privacy redaction, verification pass/fail, admin approval, recovery permissions and fraud flagging.

## Database collections
`users`, `lost_items`, `found_items`, `matches`, `verification_requests`, `notifications`, `recovery_records`, `activities` — all with `createdAt/updatedAt`, owner ids and `status`.

## Deploy to Google Cloud Run
1. Create a Firebase project; enable **Authentication → Email/Password**, **Firestore**, **Storage**. Deploy `firestore.rules`/`storage.rules` (deny-all; only the API touches data).
2. Create a Gemini key at https://aistudio.google.com/apikey and store it in Secret Manager:
   `echo -n "$KEY" | gcloud secrets create gemini-key --data-file=-`
3. Build & deploy (replace values):

        gcloud run deploy lostlink-ai --source . --region asia-south1 --allow-unauthenticated \
          --set-env-vars USE_FIREBASE=1,FIREBASE_STORAGE_BUCKET=YOUR.appspot.com,ADMIN_EMAILS=you@example.com \
          --set-secrets GEMINI_API_KEY=gemini-key:latest

   For Firebase web sign-in, build with the public web config, e.g. via Cloud Build substitutions or
   `docker build --build-arg VITE_FIREBASE_API_KEY=... --build-arg VITE_FIREBASE_AUTH_DOMAIN=... --build-arg VITE_FIREBASE_PROJECT_ID=... --build-arg VITE_FIREBASE_APP_ID=... .`
4. Grant the Cloud Run service account `Cloud Datastore User` and `Storage Object Admin`. Add the Cloud Run domain to Firebase Auth → Authorized domains.

Quickest hackathon path: skip step 1 and deploy with `SEED_DEMO=1 DEMO_PASSWORD=...` for an in-memory demo (data resets on restart; use `--max-instances 1`).

## Security notes
Helmet CSP, rate limiting, zod validation, magic-byte image checks + 4 MB cap, scrypt password hashing, HMAC JWT (built-in mode) or Firebase ID-token verification, role checks on every admin/recovery route, authenticated image serving, no secrets in the client.
