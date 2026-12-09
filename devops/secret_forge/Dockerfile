ARG VERSION='3.16.0a2-alpine3.24'
FROM python:$VERSION


ENV PATH="${PATH}:/usr/local/bin/"
WORKDIR /

RUN apk add gettext bash
RUN pip3 install bcrypt
RUN mkdir -p ./etc/prometheus

COPY --chmod=0755 ./tools/* /usr/local/bin/

ENTRYPOINT ["docker-entrypoint.sh"]
