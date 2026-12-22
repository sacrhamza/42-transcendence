#!/bin/sh


: ${DOMAIN_NAME:?}

ssh -i admin:secret.pem '
cd /tmp/
if [ -r 42-transcendence ]
then
  git clone git@github.com:sacrhamza/42-transcendence.git
else
  git pull
  ./setup.sh
fi

'
