FROM curlimages/curl

COPY ./dashboards/*.json /dashboards

COPY ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
