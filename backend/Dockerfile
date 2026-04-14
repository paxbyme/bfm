FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate

FROM base AS development
CMD ["npx", "tsx", "watch", "src/server.ts"]

FROM base AS production
RUN npm run build
CMD ["node", "dist/server.js"]
