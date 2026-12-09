#!/usr/bin/env bash

source .env

curl  -u "logstash_system:$(cat secrets/logstash/logstash_password)"   "http://localhost:${ELASTIC_PORT}/_security/_authenticate?pretty"
