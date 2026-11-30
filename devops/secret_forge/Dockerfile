ARG VERSION='3.16.0a2-alpine3.24'
FROM python:$VERSION

WORKDIR /

RUN apk add gettext bash
RUN pip3 install bcrypt
RUN mkdir -p ./etc/prometheus

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/
COPY --chmod=0755 ./tools/create_hash.py /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
