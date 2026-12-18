ARG VERSION='3.24.4'
FROM alpine:$VERSION


RUN apk add gettext
RUN adduser -h /home/prometheus -s /bin/sh -D prometheus
RUN mkdir -p /etc/prometheus &&  chown prometheus:prometheus /etc/prometheus


COPY --from=prom/prometheus:v3.13.4 /bin/promtool /bin/
COPY --from=prom/prometheus:v3.13.4 /bin/prometheus /bin/

COPY --chmod=0755 ./tools/docker-entrypoint.sh /usr/local/bin/

COPY ./config/* /etc/prometheus/

WORKDIR /home/prometheus

USER prometheus

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
