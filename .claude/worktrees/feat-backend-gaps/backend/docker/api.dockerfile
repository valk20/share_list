FROM node:22-alpine

WORKDIR /app

# production => JSON logs at info level (see src/config/config.js)
ENV NODE_ENV=production

COPY package*.json ./
RUN npm install --production

COPY . .

CMD ["node", "./src/server.js"]