FROM node:22.13.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
FROM node:22.13.0-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/data/leafbound.db
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data /app
USER node
EXPOSE 3000
CMD ["node","dist/server.mjs"]
