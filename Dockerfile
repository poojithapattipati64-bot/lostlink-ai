# ---- build the React client ----
FROM node:22-slim AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
# Firebase web config is public by design; pass at build time (optional)
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID
RUN npm run build

# ---- runtime ----
FROM node:22-slim
ENV NODE_ENV=production PORT=8080 CLIENT_DIST=/app/client/dist
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=client /client/dist /app/client/dist
USER node
CMD ["node", "src/index.js"]
