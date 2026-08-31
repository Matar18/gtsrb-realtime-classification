# Construction du bundle, puis service par nginx. L'image finale ne contient
# ni Node ni node_modules : uniquement des fichiers statiques.
FROM node:22-alpine AS builder

WORKDIR /build
COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build


FROM nginx:1.27-alpine

# Vite construit à plat dans dist/ (contrairement à l'Angular CLI, qui imbriquait
# sous dist/frontend/browser/) : le chemin source a changé, la destination non.
COPY --from=builder /build/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1
