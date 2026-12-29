# Multi-stage production Dockerfile for Loom SPA
# Stage 1: Build static assets with Vite (output directory: dist/)
FROM node:26-alpine AS builder
WORKDIR /app

# Install locked dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source (node_modules, build artifacts, .git, and .env files excluded via .dockerignore)
COPY . .
RUN npm run build

# Stage 2: Hardened non-root Nginx runtime on unprivileged port 8080
FROM nginx:1.31-alpine AS runtime

# Patch Alpine packages and configure Nginx to run cleanly as non-root user `nginx` on port 8080
RUN apk upgrade --no-cache \
    && sed -i -E '/^user[[:space:]]+/d; s,(/var)?/run/nginx\.pid,/tmp/nginx.pid,' /etc/nginx/nginx.conf \
    && rm -rf /usr/share/nginx/html/* \
    && mkdir -p /var/cache/nginx /var/log/nginx \
    && chown -R nginx:nginx /var/cache/nginx /var/log/nginx /etc/nginx/conf.d /usr/share/nginx/html \
    && touch /tmp/nginx.pid \
    && chown nginx:nginx /tmp/nginx.pid

# Register ICS proxy rate-limit zone (http context) and hardened SPA server config
COPY --chown=nginx:nginx deployment/00-ratelimit.conf /etc/nginx/conf.d/00-ratelimit.conf
COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf

# Copy Vite production bundle from builder stage
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
