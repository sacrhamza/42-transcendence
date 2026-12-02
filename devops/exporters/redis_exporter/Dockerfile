ARG VERSION='v1.99.0-alpine'
FROM oliver006/redis_exporter:$VERSION

WORKDIR /etc/redis_exporter

# RUN useradd -s /bin/sh -h /home/redis_exporter -H redis_exporter

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

