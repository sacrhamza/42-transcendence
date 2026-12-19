#!/usr/bin/env bash
set -eu -o pipefail

#  check if any service have been failed
failed_service=$(docker ps -a --filter "status=exited" --format "{{.Names}} {{.ID}} {{.Status}}"  | grep -v 'Exited (0)') || exit 0
if [[ -n "$failed_service" ]]
then
  echo "$failed_service"
  exit 1
fi
