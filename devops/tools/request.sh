#!/usr/bin/env bash


service="$1"
path="$2"
password=$(cat "./secrets/${service}/${service}_password")
user=$(cat "./secrets/${service}/${service}_user")
source .env
varname="${service^^}_PORT"
port=${!varname}
curl --fail  -u  "${user}:${password}" "http://localhost:${port}/${path}"
