FROM node:22-alpine AS compilar
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG API_URL=http://api:8080
ENV API_URL=$API_URL
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=compilar /app/.next/standalone ./
COPY --from=compilar /app/.next/static ./.next/static
COPY --from=compilar /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
