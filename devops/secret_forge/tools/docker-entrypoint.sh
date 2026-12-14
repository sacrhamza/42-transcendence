#!/usr/bin/env bash

services=(
  prometheus
  nginx_exporter
  postgres_exporter
  node_exporter
)


SECRET_DIR='/run/secrets'


log() {
  local name='secret_forge'
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# log and exit
die() {
  log "$@"
  exit 1
}

# true if file $1 is older than file $2
# else false
oldfile() {
  local file1 file2
  file1="$1" file2="$2"
  if [ "${file1}" -ot "${file2}" ]
  then
    log "${file1} is older than ${file2}"
    return 0
  fi
  return 1
}

# true if file is found
# false if it isn't
file_not_found() {
  local web_config_file="$1"
  if [ ! -f "${web_config_file}" ]
  then
    log "${web_config_file} not found"
    return 0
  fi
  return 1
}

# this function checks if users and passwords
# for every service in services array
# exists or not
check_creds_exist() {
  local user_file password_file
  if [ ! -d "${SECRET_DIR}" ]
  then
    die "secret dir ${SECRET_DIR} is not exist"
  fi
  for service in "${services[@]}"
  do
    user_file="${SECRET_DIR}/${service}_user"
    password_file="${SECRET_DIR}/${service}_password"
    if [ ! -r "${user_file}" ] || [ ! -r "${password_file}" ]
    then
      die "user or password files for service ${service} does not exist"
    fi
  done
}

# create web config for each service
# in services array and put it in /web-config/$service
create_services_web_config() {
  local web_config_dir user_file password_file web_config_file
  local password user

  check_creds_exist
  for service in "${services[@]}"
  do
    web_config_dir="/web-config/${service}"
    user_file="${SECRET_DIR}/${service}_user"
    password_file="${SECRET_DIR}/${service}_password"

    password=$(< "$password_file")
    user=$(< "$user_file")

    web_config_file="${web_config_dir}/web-config.yml"

    if  file_not_found "${web_config_file}" ||
      oldfile "${web_config_file}" "${password_file}" ||
      oldfile "${web_config_file}" "${user_file}"
  then
    echo "update ${web_config_file}"
    hash=$(create_hash.py "$password")
    echo "
basic_auth_users:
  ${user}: ${hash}
    " > "${web_config_dir}/web-config.yml"
    log "create web config for service: $service"
    echo
    fi
  done
}

# TODO: check which one older
create_redis_hash_file() {
  local service password_file
  local password hash

  service='redis_exporter'
  password_file="${SECRET_DIR}/${service}/${service}_password"
  password=$(cat "${password_file}")

  hash=$(create_hash.py  "${password}")

  echo -n "$hash" > "${SECRET_DIR}/redis_exporter/hash/redis_exporter_password_hash"
}


main() {
  create_services_web_config
  create_redis_hash_file
}

main "$@"
