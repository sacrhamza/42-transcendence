ARG VERSION='v1.99.0-alpine'
FROM oliver006/redis_exporter:$VERSION

USER root

WORKDIR /etc/redis_exporter

RUN adduser -s /bin/sh -D -H redis_exporter
RUN chown redis_exporter:redis_exporter /etc/redis_exporter

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

USER redis_exporter

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

