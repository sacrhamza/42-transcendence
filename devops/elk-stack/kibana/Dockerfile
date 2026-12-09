ARG VERSION='9.5.6-amd64'
FROM docker.elastic.co/kibana/kibana-wolfi:${VERSION}

USER root
# i need jq for parsing json
RUN apk add jq

USER kibana

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["/bin/tini", "--", "/usr/local/bin/kibana-docker"]
