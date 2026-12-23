#!/usr/bin/env sh

user_file="/run/secrets/redis_exporter_user"
password_hash_file="/run/secrets/hash/redis_exporter_password_hash"
redis_password_file="/run/secrets/redis_password"

log() {
  msg="$1"
  printf  "redis_exporter: [%s] %s\n" "$(date '+%Y-%m-%d %H:%M:%S')" "${msg}"
}

die() {
  msg="$1"
  printf "%s\n" "${msg}" 1>&1
  exit 1
}

for file in "$user_file" "$password_hash_file" "$redis_password_file"; do
    if [ ! -r "$file" ]
    then
        die "Error: Cannot read ${file}"
    fi
done

# TODO: check password and user
password_hash=$(cat "$password_hash_file")
user=$(cat "$user_file")
redis_password=$(cat "${redis_password_file}")

echo "
{
  \"redis://redis:${REDIS_PORT}\": \"${redis_password}\"
}
" > /etc/redis_exporter/redis_exporter.json

echo "$password_hash"

exec /redis_exporter -basic-auth-username="${user}" \
  -basic-auth-hash-password="${password_hash}" \
  "$@"
