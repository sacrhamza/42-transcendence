#!/usr/bin/env sh

die() {
  printf "%s" "$1" 2>&1
  exit 1
}

PROMETHEUS_PASSWORD_FILE=/run/secrets/prometheus_password
PROMETHEUS_USER_FILE=/run/secrets/prometheus_user

if [ ! -r "${PROMETHEUS_PASSWORD_FILE}" ] || [ ! -r "${PROMETHEUS_USER_FILE}" ]
then
  die "prometheus password or/and prometheus user file are either not exist or user ${USER} don't have read access"
fi

PROMETHEUS_PASSWORD=$(cat "${PROMETHEUS_PASSWORD_FILE}")
PROMETHEUS_USER=$(cat "${PROMETHEUS_USER_FILE}")

if [ -z "$(echo "${PROMETHEUS_PASSWORD}" | tr -d '\n\t\r ')" ] ||
  [ -z "$(echo "${PROMETHEUS_USER}" | tr -d '\n\t\r ')" ]
then
  die "String is empty or contains only spaces"
fi

export PROMETHEUS_PASSWORD PROMETHEUS_USER

exec /run.sh "$@"
