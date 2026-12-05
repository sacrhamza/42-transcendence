#!/usr/bin/env sh

set -e

# load env from  suf_user
# the expected format is key=value, SUF_USER='username'
SUF_USER=$(cat /run/secrets/suf_user)

# check  POSTGRES_DB POSTGRES_PORT
# are not empty
if  [ -z "$POSTGRES_DB" ] || [ -z "$POSTGRES_PORT" ]
then
  printf "no SUF_USER, SUF_PASSWORD" 1>&2
  exit 1
fi

# test postgresql is healthy or not
pg_isready --port="$POSTGRES_PORT" --username="$SUF_USER"   --dbname="$POSTGRES_DB"
