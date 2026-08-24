# ============ Stage 1: Build frontend ============
FROM node:18-alpine AS build

WORKDIR /app/web

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy frontend package files
COPY web/package.json web/package-lock.json* ./

# Install frontend dependencies (including devDependencies for build)
RUN npm install

# Copy frontend source code
COPY web/ ./

# Build frontend (output goes to ../server/public per vite.config.js)
RUN npm run build

# ============ Stage 2: Production ============
FROM node:18-alpine

WORKDIR /app

# Install build tools for native modules (better-sqlite3, sharp) + runtime deps
RUN apk add --no-cache python3 make g++ vips-dev

# Copy server package files
COPY server/package.json server/package-lock.json* ./

# Install production dependencies only
RUN npm install --omit=dev && npm cache clean --force

# Copy server source code
COPY server/ ./

# Copy built frontend from stage 1
COPY --from=build /app/server/public ./public

# Install calibre (for MOBI/AZW3 -> EPUB conversion) and unrar (for CBR comics)
RUN apk add --no-cache calibre unrar

# Create data directories
RUN mkdir -p /data/books /data/db /data/uploads /data/cache/epub

# Expose port
EXPOSE 3001

# Start server
CMD ["node", "index.js"]
