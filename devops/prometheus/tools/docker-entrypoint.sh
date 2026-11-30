#!/usr/bin/env sh
# shellcheck shell=busybox

set -eu

# SECRET_FILE='/run/secret/prometheus_password'
# PASSWORD=$(cat "$SECRET_FILE")

get_envs() {
  # shellcheck disable=SC2046
   printf "\${%s} " $(awk 'END { for (name in ENVIRON) { print name } }' < /dev/null)
} 

create_templates() {
  local template_dir scrape_dir suffix

  template_dir="/etc/prometheus/templates/"
  scrape_dir="/etc/prometheus/scrapes.d"
  suffix='.template'

  mkdir -p "$scrape_dir"
  find "${template_dir}" -type f -name "*${suffix}" | while read -r filename
  do
    relative_path="${filename#"${template_dir}"}"
    conf_file="${scrape_dir}/${relative_path%"${suffix}"}"

    # use envsubst to expand variables in template file
    # and put the output in $conf_file
    # ex: template: node.yml.template, conf_file: node.yml
    envs=$(get_envs)
    envsubst "${envs}" < "$filename" > "${conf_file}"
  done
}

create_templates

# echo "
# basic_auth_users:
#   admin: $(/usr/local/bin/generate-password.py)
# " > /etc/prometheus/web.yml
#
# exec prometheus "$@"


l
l
