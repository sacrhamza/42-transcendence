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
  run apk add "$@"
}

install-if-not-found() {
  pkg="$1"

  if ! sh -c "$CHECK_COMMAND" 1>/dev/null
  then
    install "$pkg"
  fi
}


deps=(
  'shellcheck'
  'python3'
  'py3-pip'
  'curl'
  'npm'
  )

install "${deps[@]}"
pip3 install sqlfluff --break-system-packages
pip3 install ruff --break-system-packages
npm install -g oxlint oxlint-tsgolint
