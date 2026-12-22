# Kibana service log dashboards

Each service has its own Kibana import file:

- `redis.ndjson` targets `redis-logs`.
- `postgres.ndjson` targets `postgres-logs`.
- `nginx.ndjson` targets `nginx-logs`.

Import each file from **Stack Management → Saved Objects → Import** in Kibana.
Kibana's import format is NDJSON: each file contains the data view, saved
search, and dashboard for one service.

The dashboards use Logstash's `@timestamp` ingestion time and the parsed fields
from the [Logstash pipeline](../../logstash/configs/pipelines/main.conf):

- Redis grok fields: `level`, `msg`, `pid`, and `role`.
- PostgreSQL JSON-log fields: `error_severity`, `sql_state_code`, `message`,
  `user`, `db`, `application_name`, and `query`.
- Nginx access-log grok fields: `response_status_code`, `verb`, `uriparma`,
  `client_ip`, `bytes`, `client_agent`, and `forward_for`.
