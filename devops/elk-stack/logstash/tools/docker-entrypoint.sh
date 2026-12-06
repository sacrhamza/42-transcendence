#!/usr/bin/env bash


# first thing read the file that contains the password from /run/secrets/logstash_password
# and load it as a keystore and use it in yml file

set -ue -o pipefail


log() {
  local name='kibana'
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# log and exit
die() {
  log "$@"
  exit 1
}

check_password_file() {
  if [ ! -r "$logstash_password_file" ]
  then
    die "logstash password file '${logstash_password_file}' is either not exist or don't have read access"
  fi
}

set_logstash_password() {
  logstash_password=$(< "${logstash_password_file}")

  if [ -z "$(printf "%s" "${logstash_password}" | tr -d '\n\t \r')" ]
  then
    die "String is empty or contains only spaces"
  fi
}


set_setting() {
  local setting="$1"
  local value="$2"
  printf "%s" "$value" | "$logstash_bin_dir"/kibana-keystore add "$setting" --stdin
  log "setting '${setting}' was created"
}

# if keystore exists and logstash can use it to connect so all good
# if not or the keystore does not exist, change it

main() {
  local logstash_password_file logstash_password \
    logstash_bin_dir
  logstash_password_file='/run/secrets/logstash_password'
  logstash_bin_dir='/usr/share/logstash/bin/'

  check_password_file
  set_logstash_password

  if [ ! -f /usr/share/kibana/config/kibana.keystore ]
  then
    "$logstash_bin_dir"/logstash-keystore create
  fi


  set_setting "LOGSTASH_SYSTEM_PASSWORD" "${logstash_password}"
  exec "$@"
}

main "$@"
