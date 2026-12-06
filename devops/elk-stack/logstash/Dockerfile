ARG VERSION='9.5.7'
FROM docker.elastic.co/logstash/logstash:${VERSION}

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

