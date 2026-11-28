FROM docker.io/library/node:22-alpine

ENV NODE_ENV=production \
    PORT=8000 \
    HOST=0.0.0.0

WORKDIR /app

COPY --chown=node:node package.json server.js index.html ./
COPY --chown=node:node css/ css/
COPY --chown=node:node js/ js/
COPY --chown=node:node examples/ examples/

USER node

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8000/ || exit 1

CMD ["node", "server.js"]
