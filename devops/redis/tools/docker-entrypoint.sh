#!/usr/bin/env sh

set -e

# usage: log text text text, print anything passed to this function in stdout
# and print also time
# ex: log "create init file"
log() {
  name='redis'
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# print in stderr
# and exit failure
die() {
  log "$@" 1>&2
  exit 1
}

# that func takes a file as argument
# and check read access, and check that password is valid
# and then print the password
get_cred() {
  cred_file="$1"

  # check if there is the cred file and have read access
   if [ ! -r "$cred_file" ]
  then
    die "${cred_file} file is either not exist or don't have read access"
  fi
  cred=$(cat "${cred_file}")
  # check credential
  if [ -z "$(printf "%s" "${cred}" | tr -d '\n\t \r')" ]
  then
    die "cred in ${cred_file} is empty or contains only spaces"
  fi
  echo "$cred"
}

redis_password=$(get_cred '/run/secrets/redis_password')

exec redis-server /home/redis/redis.conf --port "${REDIS_PORT}" --requirepass "${redis_password}" "$@"
