#!/usr/bin/env bash

set -eux -o pipefail

man() {
  echo hello
}

in_list() {
  local job_name="$1"
  local i
  for i in "${jobs[@]}"
  do
    if [ "$i" == "$job_name" ]
    then
      return 0
    fi
  done
  return 1
}

lint() {
  # lint sql
  lint.sh

  # lint python fastapi backend
  ruff check ./backend/fastAPI-backend/

  # lint all shell scripts
  find . -type f -name "*.sh" -exec shellcheck -x {} +

  # lint backend nestjs
  cd ./backend/nestjs-backend/
  npm install --save-dev oxlint-tsgolint
  npm run lint
}

build_all() {
  # ./orch fclean
  ./devops/tools/clean.sh
  ./setup.sh
  ./orch re_d
  # sleep 5
  # ./devops/tools/check_failed_services.sh
  # ./orch down
}

run_jobs() {
  for job in "${jobs[@]}"
  do
    "${funcs[$job]}"
  done
}

test_devops() {
 docker compose --profile ci up tests --build 
}

main() {
  local jobs args funcs job

  declare -a jobs
  declare -A funcs
  funcs['lint']='lint'
  funcs['build-all']='build_all'
  funcs['test-devops']='test_devops'
  args=("$@")

  len=${#args[@]}

  local i
  for (( i=0; i < len; i++))
  do
    job="${args[i]}"
    if in_list "$job"
    then
      echo "duplicate job $job"
      exit 1
    elif [ -z "${funcs[$job]}" ]
    then
      echo "unknown job $job"
      exit 1
    fi
    jobs+=("$job")
    run_jobs
  done
}

main "$@"
