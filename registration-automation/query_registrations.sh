#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE="$SCRIPT_DIR/.env"

# Source .env if present (for local use). In Docker, vars are injected via --env-file.
if [[ -f "$ENV_FILE" ]]; then
  set -o allexport
  source "$ENV_FILE"
  set +o allexport
fi

: "${AWS_REGION:?AWS_REGION must be set in .env}"
: "${LOG_GROUP:?LOG_GROUP must be set in .env}"

REGION="$AWS_REGION"

# Wraps aws CLI calls, prepending --profile if AWS_PROFILE is set
run_aws() {
  if [[ -n "${AWS_PROFILE:-}" ]]; then
    aws --profile "$AWS_PROFILE" "$@"
  else
    aws "$@"
  fi
}

usage() {
  echo "Usage: $0 [--dates DD-MM-YYYY DD-MM-YYYY]" >&2
  exit 1
}

START_TS=""
END_TS=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "${1}" in
    --dates)
      [[ -z "${2:-}" || -z "${3:-}" ]] && usage
      if [[ "$OSTYPE" == "darwin"* ]]; then
        START_TS=$(date -j -f '%d-%m-%Y %H:%M:%S' "$2 00:00:00" +%s)
        END_TS=$(date -j -f '%d-%m-%Y %H:%M:%S' "$3 23:59:59" +%s)
      else
        d=$(echo "$2" | awk -F- '{print $3"-"$2"-"$1}')
        START_TS=$(date -d "$d 00:00:00" +%s)
        d=$(echo "$3" | awk -F- '{print $3"-"$2"-"$1}')
        END_TS=$(date -d "$d 23:59:59" +%s)
      fi
      shift 3
      ;;
    *) usage ;;
  esac
done

# Default to previous complete calendar month if --dates not given
if [[ -z "$START_TS" ]]; then
  if [[ "$OSTYPE" == "darwin"* ]]; then
    START_TS=$(date -v-1m -v1d -v0H -v0M -v0S +%s)
    END_TS=$(date -v1d -v0H -v0M -v0S -v-1S +%s)
  else
    START_TS=$(date -d "$(date +%Y-%m-01) -1 month" +%s)
    END_TS=$(date -d "$(date +%Y-%m-01) -1 second" +%s)
  fi
fi

if [[ "$OSTYPE" == "darwin"* ]]; then
  START_HUMAN=$(date -r "$START_TS" '+%Y-%m-%d')
  END_HUMAN=$(date -r "$END_TS" '+%Y-%m-%d')
else
  START_HUMAN=$(date -d "@$START_TS" '+%Y-%m-%d')
  END_HUMAN=$(date -d "@$END_TS" '+%Y-%m-%d')
fi
echo "Querying $START_HUMAN → $END_HUMAN"

QUERY='fields @timestamp, @message
| fields strcontains(@message, "Registration sent") as registration_succeeded
| fields strcontains(@message, "Failed to register") as registration_failed
| stats sum(registration_succeeded) as registrations_succeeded, sum(registration_failed) as registrations_failed by bin(1d) as day
| sort day asc'

QUERY_ID=$(run_aws logs start-query \
  --region "$REGION" \
  --log-group-name "$LOG_GROUP" \
  --start-time "$START_TS" \
  --end-time "$END_TS" \
  --query-string "$QUERY" \
  --query 'queryId' \
  --output text)

echo "Query ID: $QUERY_ID"
echo "Waiting for results..."

while true; do
  RESPONSE=$(run_aws logs get-query-results \
    --region "$REGION" \
    --query-id "$QUERY_ID")

  STATUS=$(echo "$RESPONSE" | jq -r '.status')

  if [[ "$STATUS" == "Complete" ]]; then
    break
  elif [[ "$STATUS" == "Failed" || "$STATUS" == "Cancelled" ]]; then
    echo "Query $STATUS" >&2
    exit 1
  fi

  echo "  Status: $STATUS — retrying in 2s..."
  sleep 2
done

echo ""
echo "Results:"
echo "$RESPONSE" | jq -r '
  ["day", "registrations_succeeded", "registrations_failed"],
  (.results[] | [
    (map(select(.field == "day")) | .[0].value | split(" ")[0]),
    (map(select(.field == "registrations_succeeded")) | .[0].value),
    (map(select(.field == "registrations_failed")) | .[0].value)
  ])
  | @tsv' | column -t

RESULTS_FILE=$(mktemp /tmp/registrations_XXXXXX.json)
trap 'rm -f "$RESULTS_FILE"' EXIT
echo "$RESPONSE" > "$RESULTS_FILE"
python3 "$(dirname "$0")/generate_charts.py" "$RESULTS_FILE"
