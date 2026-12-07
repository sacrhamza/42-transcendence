FROM nginx:1.31.6-alpine-slim

RUN apk add openssl curl

COPY --chmod=0755 ./tools/healthcheck.sh  /usr/local/bin/healthcheck.sh
COPY --chmod=0755 ./docker-entrypoint.d/setup_ssl.sh  /docker-entrypoint.d/
