FROM node:20-alpine AS builder

WORKDIR /app

COPY client/package.json client/package-lock.json* ./
RUN npm ci

COPY client/ .
RUN npm run build

FROM node:20-alpine AS server

WORKDIR /app

COPY server/package.json server/package-lock.json* ./
RUN npm ci --production

COPY server/ .
COPY --from=builder /app/dist ./public

EXPOSE 3001

# do not run the app as root
USER node

CMD ["node", "src/app.js"]
