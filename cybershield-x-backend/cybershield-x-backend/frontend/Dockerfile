FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_WS_URL=ws://localhost:3000/ws
ARG VITE_API_CONTRACT_VERIFIED=true
ARG VITE_WS_CONTRACT_VERIFIED=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_API_CONTRACT_VERIFIED=$VITE_API_CONTRACT_VERIFIED \
    VITE_WS_CONTRACT_VERIFIED=$VITE_WS_CONTRACT_VERIFIED
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
