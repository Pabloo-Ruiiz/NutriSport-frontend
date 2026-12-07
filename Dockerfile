# syntax=docker/dockerfile:1

# ---------- Etapa 1: build de Angular ----------
FROM node:22-alpine AS build
WORKDIR /app

# Instala dependencias primero para aprovechar la caché de capas
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build:prod

# ---------- Etapa 2: servidor estático + proxy inverso ----------
FROM nginx:alpine

# URL del backend a la que nginx reenvía /api/. La imagen oficial de nginx
# aplica envsubst a /etc/nginx/templates/*.template al arrancar y deja el
# resultado en /etc/nginx/conf.d/.
ENV BACKEND_URL=http://nutrisport-backend:8080
# Origen de las fotos subidas por el usuario (URLs prefirmadas) para la CSP (img-src):
# MinIO en local; en Google Cloud, https://storage.googleapis.com
ENV FOTOS_URL=http://localhost:9000

# Eliminamos la configuración y la web por defecto de nginx para que solo quede la nuestra.
# Sin borrar /usr/share/nginx/html, su index.html ("Welcome to nginx!") se serviría en "/",
# porque Angular no genera index.html para la raíz (la aplicación es index.csr.html).
RUN rm -f /etc/nginx/conf.d/default.conf && rm -rf /usr/share/nginx/html/*

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/nutrisport/browser /usr/share/nginx/html

EXPOSE 80
