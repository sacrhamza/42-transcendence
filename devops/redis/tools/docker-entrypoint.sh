#!/usr/bin/env sh

redis_password_file='/run/secrets/redis_password'

if [ ! -r "${redis_password_file}" ]
then
  echo "Error: file can not read ${redis_password_file}" 1>&2
  exit 1
fi

# TODO: check  password
redis_password=$(cat "${redis_password_file}")

exec redis-server /home/redis/redis.conf --port "${REDIS_PORT}" --requirepass "${redis_password}"
