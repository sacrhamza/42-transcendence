#!/usr/bin/env bash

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


check_token_file() {
  # check if there is the token file, is regular file
  # and the user can read it
  # kibana_serivce_token_file is global variable because the main
  # have called this function
  # main has local variable with the same name
  # source: https://www.gnu.org/software/bash/manual/html_node/Shell-Functions.html
  if [ ! -r "$kibana_serivce_token_file" ]
  then
    die "kibana service token file is either not exist or don't have read access"
  fi
}

set_kibana_token() {
  service_token=$(< "${kibana_serivce_token_file}")

  if [ -z "$(printf "%s" "${service_token}" | tr -d '\n\t \r')" ]
  then
    die "String is empty or contains only spaces"
  fi
}


# kibana-keystore create --if-no-exists
# echo -e "$KIBANA_TOKEN" | kibana-keystore add elasticsearch.serviceAccountToken --stdin --force
#
setting_exist() {
  local setting="$1"
  "$kibana_bin_dir"/kibana-keystore list | grep -q "$setting"
}

get_setting() {
  local setting="$1"
  "$kibana_bin_dir"/kibana-keystore show "$setting"
}

set_setting() {
  local setting="$1"
  local value="$2"
  printf "%s" "$value" | "$kibana_bin_dir"/kibana-keystore add "$setting" --stdin
  log "setting '${setting}' was created"
}

main() {
  local kibana_serivce_token_file="/run/secrets/kibana/tokens/kibana-token"
  local service_token
  local kibana_bin_dir="/usr/share/kibana/bin/"
  local setting

  check_token_file
  set_kibana_token


  if [ ! -f /usr/share/kibana/config/kibana.keystore ]
  then
    "$kibana_bin_dir"/kibana-keystore create
  fi

  if setting_exist 'elasticsearch.serviceAccountToken'
  then
    log "setting elasticsearch.serviceAccountToken found"
    setting=$(get_setting 'elasticsearch.serviceAccountToken')
    if [[ "${setting}" != "${service_token}" ]]
    then
      log "setting not valid because it is different from serivice token in '${kibana_serivce_token_file}'"
      set_setting 'elasticsearch.serviceAccountToken' "${service_token}"
    fi
  else
      set_setting 'elasticsearch.serviceAccountToken' "${service_token}"
  fi

  exec "$@"
}

main "$@"
