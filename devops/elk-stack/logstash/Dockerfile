ARG VERSION='9.5.7'
FROM docker.elastic.co/logstash/logstash:${VERSION}

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

COPY ./configs/logstash.yml /usr/share/logstash/config/
COPY ./configs/pipelines.yml /usr/share/logstash/config/
COPY ./configs/pipelines/ /usr/share/logstash/pipeline/

# my costum script
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

# the original entrypoint script
CMD ["/usr/local/bin/docker-entrypoint"]

