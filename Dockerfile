# Admin panel: built once, then served by Caddy together with the /api proxy (see autodoctor-api/deploy/Caddyfile).
# The output is static files, so the build stage always runs natively.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /src/dist /srv
