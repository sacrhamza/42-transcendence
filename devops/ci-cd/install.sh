#!/usr/bin/env bash
set -ue -o pipefail


run() {
  if command -v sudo
  then
    sudo  "$@"
  else
    "$@"
  fi
}

install() {
  run apt-get install -y "$@"
}

install-if-not-found() {
  pkg="$1"

  if ! sh -c "$CHECK_COMMAND" 1>/dev/null
  then
    install "$pkg"
  fi
}

install_docker_compose() {
  DOCKER_CONFIG=/usr/local/lib/docker/
  mkdir -p $DOCKER_CONFIG/cli-plugins
 curl -SL https://github.com/docker/compose/releases/download/v5.6.0/docker-compose-linux-x86_64 -o $DOCKER_CONFIG/cli-plugins/docker-compose
 chmod +x $DOCKER_CONFIG/cli-plugins/docker-compose
}

deps=(
  'shellcheck'
  'python3'
  'python3-pip'
  'curl'
  'sqlfluff'
  'docker-buildx'
  )

run  apt update -y

install "${deps[@]}"

CHECK_COMMAND='docker -v' install-if-not-found 'docker.io'
if ! docker compose version 
then
  install_docker_compose
fi
