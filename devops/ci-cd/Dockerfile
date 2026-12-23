FROM docker

RUN apk add bash

# install deps

COPY --chmod=0755 ./tools/install.sh /usr/local/bin/
RUN /usr/local/bin/install.sh
RUN apk add --no-cache gcompat libstdc++

# COPY --from=docker/buildx-bin /buildx /usr/libexec/docker/cli-plugins/docker-buildx
COPY --chmod=0755 ./tools/* /usr/local/bin/


COPY ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["lint"]
