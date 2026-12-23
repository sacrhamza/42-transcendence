#!/usr/bin/env bash


create_pass() {
  file="$1"
  if [ -f "$1" ]
  then
    chmod 777 "$1"
  fi
  openssl rand -hex 32 | tr -d '\n' > "$file"
  # chown 1000:1000 "$file"
  chmod 644 "$file"
}

create_cred() {
  local service_name="$1"
  local dir_name="secrets/${service_name}/"
  local pass_file="${dir_name}/${service_name}_password"
  mkdir -p "$dir_name"

  create_pass "${pass_file}"
  printf "create pass "

  if [ $# -eq 2 ]
  then
    local user_name="$2"
    local user_file="${dir_name}/${service_name}_user"
    echo -n "${user_name}" > "${user_file}"
    printf "and user "
  fi
  echo "for ${service_name}"
}

create_web_config_dirs() {
  local services=(
    prometheus
    nginx_exporter
    postgres_exporter
    node_exporter
  )
  for service in "${services[@]}"
  do
    mkdir -p "web-config/$service"
  done
}


setup_dot_env() {
  cp ./.env.example .env
}


setup_service_creds() {
  mkdir -p secrets/postgresql/suf

  printf "postgres" > ./secrets/postgresql/postgres_user
  openssl rand -hex 32 > ./secrets/postgresql/postgres_password

  setup_dot_env
  if [ -r .env ]
  then
    source .env
  fi

  create_web_config_dirs

  # # list of services that need to create a secret file
  # services=(grafana prometheus elasticsearch)

  mkdir -p ./secrets/jwt

  create_cred 'prometheus' 'odin'
  create_cred 'redis_exporter' 'hephaestus'
  create_cred 'grafana' 'Janus'
  create_cred 'nginx_exporter' 'argus'
  create_cred 'postgres_exporter' 'pgnarok'
  create_cred 'node_exporter' 'hamza'
  create_cred 'suf' 'suf'
  create_cred 'redis'
  create_cred 'logstash'
  create_pass 'secrets/jwt/refresh_secret'
  create_pass 'secrets/jwt/access_secret'
  create_cred 'elastic' 
  create_pass 'secrets/logstash/keystore_pass'

  mkdir -p ./secrets/redis_exporter/hash/


  mkdir -p ./secrets/kibana/tokens/
}

create_necessary_dirs() {
  # logs dir
  mkdir -p ./logs/{nginx,redis,postgres}
  chmod 777 ./logs/postgres/

  # data dir
  mkdir -p data/{frontend,imgs/{avatars,communities/icons},postgres-db,prometheus-tsdb,redis-db,elastic-data,elastic-archive}

}

setup_foreign_creds() {
  # if ! python3 -c "import infisical_sdk" 2>/dev/null; then
  if [ -r ./secrets.txt ]
  then
    source ./secrets.txt
    export TOKEN ENVIRONMENT_SLUG PROJECT_ID
  fi
  echo 'setup foreign creds'
  docker run --rm -e TOKEN -e ENVIRONMENT_SLUG -e PROJECT_ID --workdir /work -v "$PWD":/work python sh \
    -c 'pip install infisicalsdk python-dotenv && /work/devops/tools/get_creds.py' 1>/dev/null
}

main() {
  if [[ "$1" == '--foreign' ]]
  then
    setup_foreign_creds 
  else
      setup_service_creds
      create_necessary_dirs
      chmod 777 -R data logs secrets web-config
      chmod 600 ./secrets/elastic/elastic_password
      chown 1000:1000 ./secrets/elastic/elastic_password
    if [[ "$1" != '--local' ]]
    then
      setup_foreign_creds 
    fi

  fi
}


main "$@"
