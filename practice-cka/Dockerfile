FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit
COPY prep.sh *.js *.html *.css ./
USER node
CMD ["node","server.js"]
