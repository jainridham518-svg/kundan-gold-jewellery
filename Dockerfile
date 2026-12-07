# Production image for the Kundan Gold API + storefront bundle
FROM node:26-bookworm-slim

WORKDIR /app

# Toolchain for better-sqlite3 native bindings + CA certs for the local RAG model download
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Reproducible install from the lockfile (legacy-peer-deps matches CI and Render)
COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .

# Public storefront, isolated admin ERP, and the precompiled server bundle
RUN npm run build:all && npm run build:server

ENV NODE_ENV=production
ENV PORT=10000

# Persistent data directory for SQLite, uploads and the local RAG cache
RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||10000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
