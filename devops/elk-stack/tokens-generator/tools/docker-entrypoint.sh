#!/usr/bin/env bash

# NOTE: there must be elastic_password in /run/secrets/elastic_password
# and ELASTIC_PORT
# if not, the script exit fail

set -ue -o pipefail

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

setup_logstash_writer() {
  local logstash_password_file="${cred_dir}/logstash_password"
  local logstash_password

  logstash_password=$(get_cred "${logstash_password_file}")

  send_request PUT "${elastic_host}/_security/role/suf_logstash_writer" '{
    "cluster": ["monitor", "manage_ilm", "manage_index_templates"],
    "indices": [
      {
        "names": ["postgres-logs*", "nginx-logs*", "redis-logs*", "nginx-errors*"],
        "privileges": ["create_index", "create", "write", "manage", "read"]
      }
    ]
  }' > /dev/null || die "failed to configure suf_logstash_writer role"

  local user_payload
  user_payload=$(jq -n --arg password "${logstash_password}" \
    '{password: $password, roles: ["suf_logstash_writer"]}')

  send_request POST "${elastic_host}/_security/user/logstash_writer" "${user_payload}" > /dev/null \
    || die "failed to configure logstash_writer user"
  log "configured least-privilege logstash_writer user and role"
}

setup_ilm_policy() {
  send_request PUT "${elastic_host}/_ilm/policy/logs-retention-policy" '{
    "policy": {
      "phases": {
        "hot": {
          "actions": {
            "rollover": { "max_age": "7d", "max_primary_shard_size": "1gb" }
          }
        },
        "warm": {
          "min_age": "7d",
          "actions": {
            "readonly": {},
            "forcemerge": { "max_num_segments": 1 }
          }
        },
        "delete": {
          "min_age": "30d",
          "actions": { "delete": {} }
        }
      }
    }
  }' > /dev/null || die "failed to create ILM policy logs-retention-policy"
  log "configured ILM retention policy logs-retention-policy"
}

http_status() {
  local url="$1"
  curl -s -o /dev/null -w '%{http_code}' -k -u "${user_password_pair}" "$url"
}

setup_index_templates_and_aliases() {
  local stream template_payload alias_status index_status reindex_payload alias_payload
  for stream in postgres-logs nginx-logs redis-logs nginx-errors
  do
    template_payload=$(jq -n --arg stream "${stream}" '{
      index_patterns: [$stream + "-*"],
      template: {
        settings: {
          "index.lifecycle.name": "logs-retention-policy",
          "index.lifecycle.rollover_alias": $stream
        }
      }
    }')

    send_request PUT "${elastic_host}/_index_template/${stream}-template" "${template_payload}" > /dev/null \
      || die "failed to create index template ${stream}-template"

    alias_status=$(http_status "${elastic_host}/_alias/${stream}")
    if [[ "${alias_status}" == "200" ]]
    then
      continue
    fi

    index_status=$(http_status "${elastic_host}/${stream}")
    if [[ "${index_status}" == "404" ]]
    then
      alias_payload=$(jq -n --arg stream "${stream}" '{
        aliases: { ($stream): { is_write_index: true } }
      }')
      send_request PUT "${elastic_host}/${stream}-000001" "${alias_payload}" > /dev/null \
        || die "failed to bootstrap rollover index ${stream}-000001"
      log "bootstrapped ${stream}-000001 with write alias ${stream}"
    elif [[ "${index_status}" == "200" ]]
    then
      send_request PUT "${elastic_host}/${stream}-000001" '{}' > /dev/null \
        || die "failed to create migration index ${stream}-000001"
      reindex_payload=$(jq -n --arg stream "${stream}" '{
        source: { index: $stream },
        dest: { index: ($stream + "-000001") }
      }')
      send_request POST "${elastic_host}/_reindex" "${reindex_payload}" > /dev/null \
        || die "failed to reindex legacy ${stream}"
      send_request DELETE "${elastic_host}/${stream}" > /dev/null \
        || die "failed to delete legacy ${stream}"
      alias_payload=$(jq -n --arg stream "${stream}" '{
        actions: [{ add: { index: ($stream + "-000001"), alias: $stream, is_write_index: true } }]
      }')
      send_request POST "${elastic_host}/_aliases" "${alias_payload}" > /dev/null \
        || die "failed to attach rollover alias ${stream}"
      log "migrated legacy index ${stream} to ILM rollover alias"
    fi
  done
}

setup_snapshot_archiving() {
  send_request PUT "${elastic_host}/_snapshot/logs_archive" '{
    "type": "fs",
    "settings": {
      "location": "/usr/share/elasticsearch/archive",
      "compress": true
    }
  }' > /dev/null || die "failed to register snapshot repository logs_archive"

  send_request PUT "${elastic_host}/_slm/policy/daily-logs-archive" '{
    "schedule": "0 30 2 * * ?",
    "name": "<logs-archive-{now/d}>",
    "repository": "logs_archive",
    "config": {
      "indices": ["postgres-logs-*", "nginx-logs-*", "redis-logs-*", "nginx-errors-*"],
      "ignore_unavailable": true,
      "include_global_state": false
    },
    "retention": {
      "expire_after": "30d",
      "min_count": 5,
      "max_count": 30
    }
  }' > /dev/null || die "failed to configure SLM policy daily-logs-archive"
  log "configured SLM snapshot archiving policy daily-logs-archive"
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
  setup_logstash_writer
  setup_ilm_policy
  setup_index_templates_and_aliases
  setup_snapshot_archiving
}


main "$@"
