ARG VERSION='3.16.0a2-alpine3.24'
FROM python:$VERSION

WORKDIR /prometheus

RUN pip3 install bcrypt
RUN apk add gettext
RUN mkdir -p ./etc/prometheus

COPY --from=prom/prometheus:v3.13.4 /bin/promtool /bin/
COPY --from=prom/prometheus:v3.13.4 /bin/prometheus /bin/

COPY --chmod=0111 ./tools/docker-entrypoint.sh /usr/local/bin/
COPY --chmod=0111 ./tools/generate-password.py /usr/local/bin/generate-password.py

COPY ./config/* /etc/prometheus/

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
