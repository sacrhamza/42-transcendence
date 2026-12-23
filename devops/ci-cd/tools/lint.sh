#!/usr/bin/env bash

set -eu -o pipefail

lint_sql() {
   sqlfluff lint --dialect postgres ./database/postgresql/docker-entrypoint.d/
}

main() {
  lint_sql
}


main "$@"
