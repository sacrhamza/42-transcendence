FROM curlimages/curl

COPY ./dashboards/*.ndjson /dashboards/

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
