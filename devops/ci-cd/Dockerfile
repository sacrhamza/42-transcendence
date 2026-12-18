FROM ubuntu:noble

WORKDIR /work

RUN apt update -y

# install deps
COPY --from=docker/buildx-bin /buildx /usr/libexec/docker/cli-plugins/docker-buildx
COPY --chmod=0755 ./tools/* /usr/local/bin/
RUN /usr/local/bin/install.sh


COPY ./tools/docker-entrypoint.sh /usr/local/bin/

# ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
