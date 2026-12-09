#!/usr/bin/env bash

source .env

curl    -H "Authorization: Bearer $(cat secrets/kibana/tokens/kibana-token)"   "http://localhost:${ELASTIC_PORT}/_security/_authenticate?pretty"
