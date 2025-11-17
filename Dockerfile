FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY client/package.json client/pnpm-lock.yaml* ./

# Install pnpm if needed, then dependencies
RUN npm install -g pnpm && pnpm install

# Copy source code
COPY client/ ./

# Build the application
RUN pnpm build

# Production stage
FROM nginx:alpine

# Copy built files from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY client/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]

