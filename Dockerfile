FROM node:22-bookworm-slim AS storefront
WORKDIR /shop/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /shop/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node server/ ./
COPY --chown=node:node --from=storefront /shop/client/build /shop/client/build
USER node
EXPOSE 8080
CMD ["node", "server.js"]
