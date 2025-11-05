# syntax=docker/dockerfile:1

# Build stage: install dev deps and compile TypeScript to dist/
FROM node:22-alpine AS builder
WORKDIR /app
ENV NODE_ENV=development

# Install dependencies (use lockfile for reproducible builds)
COPY package*.json ./
RUN npm ci

# Copy sources and local dataset files needed at runtime
COPY tsconfig.json ./
COPY src ./src
COPY ODBus_v1_data ./ODBus_v1_data

# Compile to JavaScript
RUN npm run build

# Runtime stage: install only production deps and run compiled server
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./
RUN npm ci --omit=dev && apk add --no-cache curl

# Copy compiled app and data from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/ODBus_v1_data ./ODBus_v1_data
COPY README.md ./README.md

# Expose default port (can be overridden via PORT)
EXPOSE 3000

# Basic healthcheck against /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://localhost:${PORT}/health || exit 1

# Start the server
CMD ["node", "dist/index.js"]