# Dockerfile for Next.js Web
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY turbo.json ./
COPY tsconfig.json ./

COPY apps/web ./apps/web
COPY packages/shared-types ./packages/shared-types

RUN npm install
RUN npm run build --workspace=web

FROM node:20-alpine AS runner

WORKDIR /app

COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["node", "apps/web/server.js"]
