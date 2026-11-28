# Stage 1: build the app
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci                      # clean install, exactly the versions in package-lock.json
COPY . .
ARG VITE_LOG_LEVEL=info         # VITE_* values are baked in at BUILD time, not at runtime
ENV VITE_LOG_LEVEL=$VITE_LOG_LEVEL
RUN npm run build

# Stage 2: serve the built files
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80