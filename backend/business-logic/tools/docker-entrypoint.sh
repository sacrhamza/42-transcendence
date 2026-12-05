#!/usr/bin/env sh

set -eu

SUF_USER=$(cat /run/secrets/suf_user)
SUF_PASSWORD=$(cat /run/secrets/suf_password)

POSTGRES_URL="postgresql://${SUF_USER}:${SUF_PASSWORD}@postgresql:${POSTGRES_PORT}/${POSTGRES_DB}" \
npx prisma db pull --config=prisma7.config.ts

exec "$@"
