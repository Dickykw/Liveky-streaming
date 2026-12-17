FROM node:22-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY public ./public
ENV WEB_PORT=8080 RTMP_PORT=1935 DATA_DIR=/app/data
VOLUME ["/app/data"]
EXPOSE 8080 1935
CMD ["node", "server.js"]
