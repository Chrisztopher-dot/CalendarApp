# Multi-stage Dockerfile for Calendar Organizer SPA

# Stage 1: Build static assets
FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source code and build
COPY . .
RUN npm run build

# Stage 2: Ultra-lightweight Nginx web server
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

# Remove default nginx html
RUN rm -rf ./*

# Copy built assets from builder stage
COPY --from=builder /app/dist .

# Copy custom Nginx configuration (rate-limit zone, reusable security headers + server block)
COPY deployment/security-headers.conf /etc/nginx/snippets/lifeatlas-security-headers.conf
COPY deployment/00-ratelimit.conf /etc/nginx/conf.d/00-ratelimit.conf
COPY deployment/nginx.conf /etc/nginx/conf.d/default.conf

# Expose HTTP port 80
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

# Run nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
