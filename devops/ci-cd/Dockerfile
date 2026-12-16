FROM ubuntu:noble

WORKDIR src

RUN apt update -y

RUN mkdir -p $PWD

# install deps
COPY --chmod=0755 ./install.sh /usr/local/bin/
RUN /usr/local/bin/install.sh


COPY ./tools/docker-entrypoint.sh /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
