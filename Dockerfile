FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node index.html app.js server.mjs ./
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server.mjs"]
