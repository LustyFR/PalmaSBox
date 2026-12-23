FROM node:22-alpine
WORKDIR /app
COPY package.json .
RUN npm install --omit=dev --no-audit --no-fund
COPY *.js ./
COPY public ./public
USER node
CMD ["node", "index.js"]
