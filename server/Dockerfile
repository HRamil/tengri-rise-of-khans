# Build from the repository root:  docker compose -f server/docker-compose.yml up -d --build
FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci --omit=dev
COPY src/game src/game
COPY server server
WORKDIR /app/server
ENV PORT=3000 DATA_DIR=/data
EXPOSE 3000
CMD ["npx", "tsx", "index.ts"]
