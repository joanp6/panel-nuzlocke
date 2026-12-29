FROM node:22-alpine
WORKDIR /app
COPY *.mjs ./
RUN node preparar-datos.mjs && mkdir /guardados && chown node:node /guardados
USER node
ENV DATOS=/guardados TZ=Europe/Madrid
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/salud || exit 1
CMD ["node", "servidor.mjs"]
