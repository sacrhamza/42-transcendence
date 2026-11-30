#!/usr/bin/env bash


services=(
  prometheus
  nginx_exporter
  postgres_exporter
  )

SECRET_DIR='/run/secrets/'

for service in "${services[@]}"
do
  user_file="${SECRET_DIR}/${service}_user"
  password_file="${SECRET_DIR}/${service}_password"

  password=$(cat "$password_file")
  user=$(cat "$user_file")

  echo "
basic_auth_users:
  $user: $(/usr/local/bin/create_hash.py "$password")
  " > "/web-config/$service/web-config.yml"
done


service='redis_exporter'
password_file="${SECRET_DIR}/${service}_password"
password=$(cat "${password_file}")
/usr/local/bin/create_hash.py  "${password}" > /secrets/redis_exporter/redis_password_hash
