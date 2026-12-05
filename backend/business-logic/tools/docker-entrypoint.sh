#!/usr/bin/env sh

set -eu

SUF_USER=$(cat /run/secrets/suf_user)
SUF_PASSWORD=$(cat /run/secrets/suf_password)
REDIS_PASSWORD=$(cat /run/secrets/redis_password)

export POSTGRES_URL="postgresql://${SUF_USER}:${SUF_PASSWORD}@postgresql:${POSTGRES_PORT}/${POSTGRES_DB}"
export REDIS_URL="redis://default:${REDIS_PASSWORD}@redis:${REDIS_PORT}"

npx prisma db pull

exec "$@"
