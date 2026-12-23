#!/usr/bin/env bash


# first thing read the file that contains the password from /run/secrets/elastic_password
# and load it as a keystore and use it in yml file

set -ue -o pipefail


# print in stderr
# and exit failure
die() {
  echo "$@" 1>&2
  exit 1
}

# usage: log text text text, print anything passed to this function in stdout
# and print also time
# ex: log "create init file"
log() {
  local name='logstash'
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}


# that func takes a file as argument
# and check read access, and check that password is valid
# and then print the password
get_cred() {
  local cred_file
  local cred
  cred_file="$1"

  # check if there is the cred file and have read access
   if [ ! -r "$cred_file" ]
  then
    die "${cred_file} file is either not exist or don't have read access"
  fi
  cred=$(< "${cred_file}")
  # check credential
  if [ -z "$(printf "%s" "${cred}" | tr -d '\n\t \r')" ]
  then
    die "cred in ${cred_file} is empty or contains only spaces"
  fi
  echo "$cred"
}


set_setting() {
  local setting="$1"
  local value="$2"
  printf "%s" "$value" | "$logstash_bin_dir"/logstash-keystore add "$setting" --stdin --force
  log "setting '${setting}' was updated"
}

# if keystore exists and logstash can use it to connect so all good
# if not or the keystore does not exist, change it

main() {
  local logstash_password_file logstash_password \
    logstash_bin_dir

  logstash_password_file='/run/secrets/logstash_password'
  logstash_bin_dir='/usr/share/logstash/bin/'

  log 'read password and check if it is valid'
  logstash_password=$(get_cred "${logstash_password_file}")
  log 'password is valid'

   export LOGSTASH_KEYSTORE_PASS

   LOGSTASH_KEYSTORE_PASS=$(get_cred '/run/secrets/keystore_pass')

  log 'check if keystore is created'
  if [ ! -f /usr/share/logstash/config/logstash.keystore ]
  then
    log 'try to create keystore'
    "$logstash_bin_dir"/logstash-keystore create
    log 'create keystore'
  fi


  set_setting "LOGSTASH_PASSWORD" "${logstash_password}"
  exec "$@"
}

main "$@"
