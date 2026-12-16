FROM node:24-alpine AS compiler
WORKDIR /game
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit
FROM node:24-alpine
WORKDIR /game
ENV NODE_ENV=production
COPY --from=compiler /game/node_modules ./node_modules
COPY --from=compiler /game/build ./build
COPY --from=compiler --chown=node:node /game/dist ./dist
COPY --chmod=644 package.json .
USER node
CMD ["node","build/server/main.js"]
