#!/usr/bin/env bash

# NOTE: there must be elastic_password in /run/secrets/elastic_password
# and ELASTIC_PORT
# if not, the script exit fail

set -ue -o pipefail
# set -x

die() {
  echo "$@" 1>&2
  exit 1
}

# usage: log text text text, print anything passed to this function in stdout
# and print also time
# ex: log "create init file"
log() {
  local name='tokens-generator'
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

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

# send request
# first arg: method, second url
send_request() {
  local method="$1"
  local url="$2"
  # local data="$3"
  if [[ $# -eq 2 ]]
  then
    curl --fail -s -k -X "$method" -u "${user_password_pair}" "$url"
  else
    local data
    data="$3"
    curl --fail -s -H "Content-Type: application/json" -s -k -X "$method" -u "${user_password_pair}" "$url" --data "${data}"
  fi
}

ping_elastic() {
  send_request GET "elastic:${ELASTIC_PORT}"
}

# check if elastic token exists
# eg: token_found kibana kibana-token
token_found() {
  local service="$1"
  local token_name="$2"
  local cred_url="${elastic_host}/_security/service/elastic/${service}/credential"
  local json

  json="$(send_request GET "$cred_url")"
  { 
    echo -n "${json}" |
      jq --exit-status --raw-output0 ".tokens.\"${token_name}\""; 
  }  2> /dev/null 1>&2
}



# delete elastic service token if one with token_name found
# eg: delete_token_if_found 'kibana' 'kibana-token'
delete_token_if_found() {
  local service="$1"
  local token_name="$2"
  local cred_url="${elastic_host}/_security/service/elastic/${service}/credential/token/kibana-token"

  if token_found "$service" "$token_name"
  then
    log "${token_name} for service ${service} found"

    # curl --fail -s -k -X DELETE -u "${user_password_pair}" \
    #   "${cred_url}/token/kibana-token" 2>/dev/null 1>&2
    send_request DELETE "$cred_url" || die "curl failed to delete token ${token_name}"
    log "${token_name} for service ${service} deleted successfully"
  fi
}

# NOTE: here i can use bash mechanism
# local variables in a function will become
# global for functions that have been called
# inside the first one
# but for readability i choose this method
# eg: create_new_token kibana kibana-token
# insead of : crate_new_token and use the method
# i described above
create_new_token() {
  local service="$1"
  local token_name="$2"
  local cred_url="${elastic_host}/_security/service/elastic/${service}/credential/token/$token_name"
  local json

  # create kibana token to use to connect to elasticsearch
  json="$(send_request POST "${cred_url}")" || die "curl failed to create new token $token_name for service $service"
  echo -n "${json}" | jq -r ".token.value"
}

create_kibana_token() {
  local kibana_token token_name kiban_token_file

  token_name='kibana-token'
  kiban_token_file="${cred_dir}/kibana/tokens/$token_name"

  if  ! token_found kibana "$token_name"
  then
    log "try to create a new kibana token: $token_name"
    kibana_token=$(create_new_token kibana "$token_name")
    log "token ${token_name} created for service kibana"
    echo -n "$kibana_token" > "$kiban_token_file"
  elif [ ! -f "${kiban_token_file}" ]
  then
    log "token file not found"
    delete_token_if_found kibana "${token_name}"
    kibana_token=$(create_new_token 'kibana' "${token_name}")
    log "token ${token_name} created for service kibana"
    echo -n "$kibana_token" > "$kiban_token_file"
    chmod +w "${kiban_token_file}"
  else
    log "all good"
  fi
}

change_logstach_password() {
  local logstash_password_file logstash_password

  logstash_password_file='/run/secrets/logstash_password'
  logstash_password=$(get_cred "${logstash_password_file}")

  log "try to change logstash password"

  send_request POST "${elastic_host}/_security/user/logstash_system/_password" "{\"password\": \"${logstash_password}\"}"

  log "logstash password changed successfully"
}


main() {
  local cred_dir user_password_pair \
    elastic_host elastic_password elastic_password_file

  cred_dir='/run/secrets/'
  elastic_password_file="${cred_dir}/elastic_password"

  # elastic admin password
  elastic_password=$(get_cred "${elastic_password_file}")

  # compinason of elastic user password for curl to work
  user_password_pair="elastic:${elastic_password}"
  # elastic server url
  elastic_host="http://elastic:${ELASTIC_PORT}"

  create_kibana_token
  change_logstach_password
}


main "$@"
