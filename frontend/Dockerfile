ARG VERSION=26-bookworm-slim
FROM node:${VERSION}

WORKDIR /app

COPY ./srcs/SUF/package.json .

RUN npm install

COPY ./srcs/SUF/ .

ENTRYPOINT ["npm", "run", "start"]
