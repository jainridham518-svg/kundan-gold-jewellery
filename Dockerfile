# Production Dockerfile for Kundan Gold Backend & Frontend Bundle
FROM node:20-bookworm-slim AS base

WORKDIR /app

# Build toolchain for better-sqlite3 native bindings + CA certs for the RAG model download
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .

# Build both production bundles (public storefront + isolated admin ERP)
RUN npm run build:all

# Persistent data directory for SQLite, uploads and the local RAG cache
RUN mkdir -p /app/data

EXPOSE 10000

ENV NODE_ENV=production

# PORT is supplied by the host (Render injects it); server.ts defaults to 3000 otherwise.
CMD ["npx", "tsx", "server.ts"]
