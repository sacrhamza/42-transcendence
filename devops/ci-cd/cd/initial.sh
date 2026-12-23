#!/bin/sh


: "${DOMAIN_NAME:?}"

ssh -i "admin:$DOMAIN_NAME" '
cd /tmp/
if [ ! -d 42-transcendence ]
then
  git clone git@github.com:sacrhamza/42-transcendence.git
  42-transcendence
  ./orch up_d
else
  git pull
  ./setup.sh
fi
'
