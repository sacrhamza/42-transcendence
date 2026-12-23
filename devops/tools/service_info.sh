#!/usr/bin/bash


service="$1"

password=$(cat "./secrets/${service}/${service}_password")
user=$(cat "./secrets/${service}/${service}_user")
source .env
varname="${service^^}_PORT"
port=${!varname}

echo "service => ${service}



user      ${user}
password  ${password}
port      ${port}
curl -u \"${user}:${password}\" $(echo "$service" | tr '_' '-'):${port}
curl -u \"${user}:${password}\" localhost:${port}
"
