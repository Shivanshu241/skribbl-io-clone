FROM node:22-alpine AS build

WORKDIR /app

COPY package.json bun.lock ./
RUN npm install --no-package-lock --ignore-scripts

COPY . .
RUN npm run build

FROM node:22-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY package.json bun.lock ./
RUN npm install --omit=dev --no-package-lock --ignore-scripts

COPY --from=build /app/dist ./dist
COPY server.ts ./
COPY server ./server
COPY src ./src

EXPOSE 3000
CMD ["node", "--import", "tsx", "server.ts"]
