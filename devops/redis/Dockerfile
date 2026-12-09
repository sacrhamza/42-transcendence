FROM redis:8.10.3-alpine

RUN mkdir /var/log/redis
RUN chown redis:redis /var/log/redis

USER redis


COPY --from=nginx/nginx-prometheus-exporter:1.5.3 /usr/bin/* /usr/bin/
COPY --chmod=755 ./tools/docker-entrypoint.sh /usr/local/bin/
COPY  ./configs/redis.conf /home/redis/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
