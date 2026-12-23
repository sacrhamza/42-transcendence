#!/bin/sh

die() {
  echo "$@" 1>&2
  exit 1
}

# usage: log text text text, print anything passed to this function in stdout
# and print also time
# ex: log "create init file"
log() {
  name=''
  echo  "${name}: [$(date '+%Y-%m-%d %H:%M:%S')] $*"
}
