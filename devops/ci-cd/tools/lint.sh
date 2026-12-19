#!/usr/bin/env bash

set -eu -o pipefail

lint_sql() {
   sqlfluff lint --dialect postgres ./database/postgresql/docker-entrypoint.d/
}

# lint_shell_scripts() {
#   shellcheck $(find ./ -name '*.sh')
# }


main() {
  lint_sql
}


main "$@"
