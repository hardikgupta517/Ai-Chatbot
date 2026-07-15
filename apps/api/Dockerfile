# Dockerfile for NestJS API
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Copy root package.json and workspace configuration
COPY package*.json ./
COPY turbo.json ./
COPY tsconfig.json ./

# Copy applications and packages
COPY apps/api ./apps/api
COPY packages/database ./packages/database
COPY packages/shared-types ./packages/shared-types

# Install dependencies and build
RUN npm install
RUN npx prisma generate --schema=./packages/database/prisma/schema.prisma
RUN npm run build --workspace=api

# Production image
FROM node:20-alpine AS runner

WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/packages/database ./packages/database

EXPOSE 3001
ENV NODE_ENV=production

CMD ["node", "apps/api/dist/main"]
