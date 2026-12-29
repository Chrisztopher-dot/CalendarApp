# Multi-stage Dockerfile for Loom SPA (non-root nginx-unprivileged)

# Stage 1: Build static assets
FROM node:26-alpine AS builder
WORKDIR /app

# Install locked dependencies
COPY package*.json ./
RUN npm ci

# Copy application source (secrets/dev files excluded via .dockerignore) and build
COPY . .
RUN npm run build

# Stage 2: Hardened non-root Nginx web server
FROM nginxinc/nginx-unprivileged:alpine
WORKDIR /usr/share/nginx/html

# Copy built static assets owned by non-root nginx user
COPY --from=builder --chown=nginx:nginx /app/dist .

# Copy custom Nginx configuration (rate-limit zone, reusable security headers + server block)
COPY --chown=nginx:nginx deployment/security-headers.conf /etc/nginx/snippets/loom-security-headers.conf
COPY --chown=nginx:nginx deployment/00-ratelimit.conf /etc/nginx/conf.d/00-ratelimit.conf
COPY --chown=nginx:nginx deployment/nginx.conf /etc/nginx/conf.d/default.conf

USER nginx

# Unprivileged HTTP port
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
