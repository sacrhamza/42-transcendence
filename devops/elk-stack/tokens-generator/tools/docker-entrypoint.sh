#!/usr/bin/env bash

# NOTE: there must be elastic_password in /run/secrets/elastic_password
# and ELASTIC_PORT
# if not, the script exit fail

set -ue -o pipefail

PASSWORD_FILE="/run/secrets/elastic_password"

die() {
  printf "%s" "$@" 2>&1
  exit 1
}

# NOTE: alpine sh and command echo does have -e support
# for that supress shellcheck error for echo
log() {
  if [ "${DEVOLEPMENT}" = "true" ]
  then
    /bin/echo -e  "\033[35mKIBANA: \033[33m[$(date '+%Y-%m-%d %H:%M:%S')] \033[32m[$*]\033[0m"
  else
    printf  "tokens-generator: [%s] $*\n" "$(date '+%Y-%m-%d %H:%M:%S')"
  fi
}

check_password_file() {
  # check if there is the password, is regular file
  # and the user can read it
  if [ ! -r "$PASSWORD_FILE" ]
  then
    die "elastic password file is either not exist or don't have read access"
  fi
}

set_elastic_password() {
  # $(<) is undefined in sh
  # but in bash you can use $(<) which is faster
  # then $(cat file) source=>
  # https://www.gnu.org/software/bash/manual/html_node/Command-Substitution.html
  # note: when assigning there is no word splitting
  ELASTIC_PASSWORD=$(< "${PASSWORD_FILE}")

  if [ -z "$(printf "%s" "${ELASTIC_PASSWORD}" | tr -d '\n\t \r')" ]
  then
    die "String is empty or contains only spaces"
  fi
}

send_request() {
  local method="$1"
  local url="$2"
  curl --fail -s -k -X "$method" -u "${USER_PASSWORD_PAIR}" "$url"
}

ping_elastic() {
  send_request GET "elastic:${ELASTIC_PORT}"
}

# check if elastic token exists
# eg: token_found kibana kibana-token
token_found() {
  local service="$1"
  local token_name="$2"
  local cred_url="${ELASTIC_HOST}/_security/service/elastic/${service}/credential"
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
  local cred_url="${ELASTIC_HOST}/_security/service/elastic/${service}/credential/token/kibana-token"

  if token_found "$service" "$token_name"
  then
    log "${token_name} for service ${service} found"

    # curl --fail -s -k -X DELETE -u "${USER_PASSWORD_PAIR}" \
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
  local cred_url="${ELASTIC_HOST}/_security/service/elastic/${service}/credential/token/$token_name"
  local json

  # create kibana token to use to connect to elasticsearch
  json="$(send_request POST "${cred_url}")" || die "curl failed to create new token $token_name for service $service"
  echo -n "${json}" | jq -r ".token.value"
}

create_kibana_token() {
  local kibana_token token_name kiban_token_file
  token_name='kibana-token'
  kiban_token_file="${CRED_DIR}/kibana/tokens/$token_name"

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
  else
    log "all good"
  fi
}


main() {
  check_password_file
  set_elastic_password

  CRED_DIR='/run/secrets/'
  # KIBANA_TOKENS_DIR="${CRED_DIR}/kibana"
  # LOGSTASH_TOKENS_DIR="${CRED_DIR}/logstash"

  # compinason of elastic user password for curl to work
  USER_PASSWORD_PAIR="elastic:${ELASTIC_PASSWORD}"

  # elastic server url
  ELASTIC_HOST="http://elastic:${ELASTIC_PORT}"

  create_kibana_token

  # create_logstash_api_token
  # if [ ! -f "${KIBANA_TOKENS_DIR}/logstash-token" ] ||  ! token_found "logstash-token" 
  # then
  #   log "try to create a new logstash token"
  #   logstash_token=$(create_new_token logstash "logstash-token")
  #   echo -n "$logstash_token"
  # fi
}


main "$@"
