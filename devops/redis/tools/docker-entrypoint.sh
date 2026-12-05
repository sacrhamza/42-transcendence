#!/usr/bin/env sh

<<<<<<< HEAD
redis_password_file='/run/secrets/redis_password'

if [ ! -r "${redis_password_file}" ]
then
  echo "Error: file can not read ${redis_password_file}" 1>&2
  exit 1
fi

# TODO: check  password
redis_password=$(cat "${redis_password_file}")

exec redis-server --port "${REDIS_PORT}" --requirepass "${redis_password}"
=======
. /run/secrets/redis_password

: ${REDIS_PORT:?REDIS_PORT is required}
: ${REDIS_PASSWORD:?REDIS_PASSWORD is required}

exec redis-server --port "${REDIS_PORT}" --requirepass "${REDIS_PASSWORD}"
>>>>>>> origin/frontend
