<<<<<<<< HEAD:devops/redis/Dockerfile
FROM redis:8.10.3-alpine

USER redis
========
ARG VERSION='3.24.2'
FROM alpine:${VERSION}
>>>>>>>> origin/frontend:devops/object_storage/nginx-prometheus-exporter/Dockerfile

COPY --from=nginx/nginx-prometheus-exporter:1.5.3 /usr/bin/* /usr/bin/
COPY --chmod=755 ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
