FROM node:20-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN mkdir -p /uploads
EXPOSE 4000
CMD ["npm", "start"]
