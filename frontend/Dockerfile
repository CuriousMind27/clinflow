# ---- build the React app ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --non-interactive --network-timeout 600000
COPY . .
# Empty backend URL = same origin; nginx proxies /api to the backend container.
ENV REACT_APP_BACKEND_URL="" \
    DISABLE_EMERGENT_OVERLAY=true \
    GENERATE_SOURCEMAP=false \
    CI=false
RUN yarn build

# ---- serve it ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
