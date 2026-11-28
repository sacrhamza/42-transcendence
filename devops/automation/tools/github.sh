#!/usr/bin/env bash

export DISCORD_HOOK

PARENT_DIR=$(dirname "$0")

source "$PARENT_DIR/discord_tools.sh"

send_to_channel() {
  # "$PARENT_DIR/send.sh" -t "<@${BRANCH}_legend> : new commit"
  commit
}


send_to_all_channels() {
  DISCORD_HOOK="$FRONTEND_HOOK" send_to_channel
  DISCORD_HOOK="$BACKEND_HOOK" send_to_channel
  DISCORD_HOOK="$DATABASE_HOOK" send_to_channel
}




case "${BRANCH}" in
  'main') send_to_all_channels
          exit ;;
  'devops') DISCORD_HOOK="$DEVOPS_HOOK" ;;
  'backend' | 'feature/authentication' | 'feature/friends') DISCORD_HOOK="$BACKEND_HOOK";;
  'frontend') DISCORD_HOOK="$FRONTEND_HOOK";;
  'database') DISCORD_HOOK="$DATABASE_HOOK";;
esac

send_to_channel

