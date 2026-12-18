#!/usr/bin/env bash
# Buddy composed statusline.
#
# Runs a "primary" statusline command (e.g. statusline) on row 1,
# then the buddy bodhisattva on the following rows — both fed the same
# stdin JSON from Claude Code.
#
# Each component remains independently usable; this wrapper just stacks them.
#
# Configuration (all optional):
#   BUDDY_PRIMARY_STATUSLINE  Path to a primary statusline command. If unset,
#                             the script tries the sibling statusline in
#                             the same checkout, then the sdd-misc-plugins
#                             cache, then $CLAUDE_CONFIG_DIR/statusline.sh,
#                             then nothing.
#   buddy-statusline-primary-off and buddy-statusline-self-off are marker
#   files in the Claude Code profile. Each hides its part of the composed display.
#   buddy-statusline-light is a third marker: with it the display is one row
#   (model, ctx, 5h, 7d, branch) and neither the primary script, Buddy's rows nor the
#   caveman badge run. Remove the file to get the full display back.

set -u

# -- Read stdin once so we can fan it out --
INPUT=$(cat)

# ── Rate limit cache ─────────────────────────────────────────────────────────
# Per-instance: each CC config dir has its own credentials and cache file.
# CLAUDE_CONFIG_DIR is set by CC; falls back to ~/.claude.

_CFG="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
_CREDS="$_CFG/.credentials.json"
_CACHE="$_CFG/statusline-usage-cache.json"
_LOCK="$_CFG/statusline-usage-cache.lock"

_fetch_usage() {
  command -v curl &>/dev/null || return
  command -v jq   &>/dev/null || return
  [[ -f "$_CREDS" ]] || return

  local token
  token=$(jq -r '.claudeAiOauth.accessToken // empty' "$_CREDS" 2>/dev/null)
  [[ -z "$token" ]] && return

  local now body_file header_file http_code retry_secs body
  now=$(date +%s)
  body_file=$(mktemp)
  header_file=$(mktemp)

  http_code=$(curl -s -o "$body_file" -D "$header_file" -w "%{http_code}" \
    -H "Authorization: Bearer $token" \
    -H "anthropic-beta: oauth-2025-04-20" \
    "https://api.anthropic.com/api/oauth/usage" 2>/dev/null) || http_code="0"

  body=$(cat "$body_file" 2>/dev/null)
  retry_secs=$(grep -i "^retry-after:" "$header_file" 2>/dev/null \
    | tr -d '\r' | awk '{print $2}' | grep -E '^[0-9]+$' || echo "3600")
  [[ -z "$retry_secs" ]] && retry_secs=3600
  rm -f "$body_file" "$header_file"

  local tmp
  tmp=$(mktemp)

  if [[ "$http_code" == "200" ]]; then
    echo "$body" | jq --argjson now "$now" \
      '. + {fetched_at: $now, stale: false, retry_after: 0}' \
      > "$tmp" 2>/dev/null && mv "$tmp" "$_CACHE" || rm -f "$tmp"

  elif [[ "$http_code" == "429" ]]; then
    local retry_at=$(( now + retry_secs ))
    if [[ -f "$_CACHE" ]]; then
      jq --argjson now "$now" --argjson ra "$retry_at" \
        '. + {fetched_at: $now, stale: true, retry_after: $ra}' \
        "$_CACHE" > "$tmp" 2>/dev/null && mv "$tmp" "$_CACHE"
    else
      jq -n --argjson now "$now" --argjson ra "$retry_at" \
        '{fetched_at: $now, stale: true, retry_after: $ra}' \
        > "$_CACHE" 2>/dev/null
    fi
    rm -f "$tmp"

  else
    # Network failure or unexpected status — mark stale, retry in 1h
    if [[ -f "$_CACHE" ]]; then
      jq --argjson now "$now" \
        '. + {fetched_at: $now, stale: true, retry_after: 0}' \
        "$_CACHE" > "$tmp" 2>/dev/null && mv "$tmp" "$_CACHE"
    else
      jq -n --argjson now "$now" \
        '{fetched_at: $now, stale: true, retry_after: 0}' \
        > "$_CACHE" 2>/dev/null
    fi
    rm -f "$tmp"
  fi
}

_maybe_refresh_cache() {
  command -v jq &>/dev/null || return

  local now fetched_at retry_after cache_age
  now=$(date +%s)
  fetched_at=0
  retry_after=0

  if [[ -f "$_CACHE" ]]; then
    fetched_at=$(jq -r '.fetched_at // 0' "$_CACHE" 2>/dev/null || echo 0)
    retry_after=$(jq -r '.retry_after // 0' "$_CACHE" 2>/dev/null || echo 0)
  fi

  cache_age=$(( now - fetched_at ))
  (( cache_age < 300 )) && return   # Fresh (<5m) — no refresh needed
  (( now <= retry_after )) && return  # 429-blocked — honour retry_after

  # Acquire lock — skip if another render is mid-fetch (lock < 30s old)
  if [[ -f "$_LOCK" ]]; then
    local lock_mtime lock_age
    lock_mtime=$(stat -c %Y "$_LOCK" 2>/dev/null || echo 0)
    lock_age=$(( now - lock_mtime ))
    (( lock_age < 30 )) && return
  fi

  touch "$_LOCK" 2>/dev/null
  ( _fetch_usage; rm -f "$_LOCK" ) &>/dev/null &
  disown 2>/dev/null || true
}

_creds_token_missing() {
  # True only when .credentials.json EXISTS but holds no accessToken — the state
  # of a profile that logs in with a long-lived CLAUDE_CODE_OAUTH_TOKEN. Such a
  # token has no user:profile scope, and with no stored token _fetch_usage
  # returns before it can mark the cache stale. The cache can then never
  # refresh, so merging it would show old numbers as current. An absent file is
  # not this state (API-key users, fresh installs): the cache is left alone.
  [[ -f "$_CREDS" ]] || return 1
  command -v jq &>/dev/null || return 1
  [[ -z "$(jq -r '.claudeAiOauth.accessToken // empty' "$_CREDS" 2>/dev/null)" ]]
}

_merge_cache() {
  command -v jq &>/dev/null || { echo "$INPUT"; return; }
  [[ -f "$_CACHE" ]] || { echo "$INPUT"; return; }
  # No stored token → cache is unrefreshable. Keep CC's own stdin untouched,
  # so native rate_limits (Pro/Max) still show and nothing stale is invented.
  _creds_token_missing && { echo "$INPUT"; return; }

  local merged
  merged=$(jq -s '
    def to_epoch:
      if . == null then null
      else (sub("\\.[0-9]+"; "") | sub("\\+00:00$"; "Z") | fromdateiso8601)
      end;
    def adapt:
      if . == null then null
      else {
        used_percentage: (.utilization // null),
        resets_at: (.resets_at | to_epoch)
      }
      end;
    .[0] + {
      rate_limits: {
        five_hour: (.[1].five_hour | adapt),
        seven_day: (.[1].seven_day | adapt),
        scoped: ([.[1].limits[]? | select(.kind == "weekly_scoped") | {model: (.scope.model.display_name // "?"), pct: .percent}])
      },
      rate_limits_stale: (.[1].stale // false)
    }
  ' <(echo "$INPUT") "$_CACHE" 2>/dev/null)

  echo "${merged:-$INPUT}"
}

# Run cache refresh (non-blocking: skip if locked) then merge into INPUT
_maybe_refresh_cache
INPUT=$(_merge_cache)

# ── Light display ────────────────────────────────────────────────────────────
# The marker buddy-statusline-light in the profile switches the whole display to one
# row: model │ ctx │ 5h │ 7d │ ⎇ branch ✱n. It starts no primary script, no Buddy rows
# and no caveman badge. One jq call reads stdin; one git call reads the branch.

# _light_gauge <label> <percent> [stale] — "label N%", the number green / yellow / red;
# a dim ~ before the number when <stale> is "true" (the cache could not refresh)
_light_gauge() {
  local c=$'\033[32m' s=""
  if (( $2 >= 85 )); then c=$'\033[31m'; elif (( $2 >= 60 )); then c=$'\033[33m'; fi
  [[ "${3:-}" == true ]] && s=$'\033[90m~\033[0m'
  printf '%s%s%s %s%s%s%%%s' $'\033[90m' "$1" $'\033[0m' "$s" "$c" "$2" $'\033[0m'
}

render_light() {
  command -v jq &>/dev/null || return 0
  local F=()
  readarray -d '' -t F < <(printf '%s' "$INPUT" | jq -j '
    def pct: if type == "number" then round else "" end;
    [
    (.model.display_name // ""),
    (.context_window.used_percentage | pct),
    (.rate_limits.five_hour.used_percentage | pct),
    (.rate_limits.seven_day.used_percentage | pct),
    (.session_id // ""),
    ([.workspace.current_dir, .cwd, .workspace.project_dir] | map(select(type == "string" and length > 0)) | first // ""),
    (if .rate_limits_stale == true then "true" else "" end),
    "end"
    ][] | tostring | gsub("\u0000"; "") + "\u0000"' 2>/dev/null)
  [[ "${F[7]:-}" == end ]] || return 0

  local parts=()
  [[ -n "${F[0]}" ]] && parts+=("${F[0]}")
  [[ -n "${F[1]}" ]] && parts+=("$(_light_gauge ctx "${F[1]}")")
  [[ -n "${F[2]}" ]] && parts+=("$(_light_gauge 5h "${F[2]}" "${F[6]}")")
  [[ -n "${F[3]}" ]] && parts+=("$(_light_gauge 7d "${F[3]}" "${F[6]}")")

  # Directory for git: the codescout-active marker of this session, else stdin.
  local dir="${F[5]}" marker="$_CFG/codescout-active/${F[4]}" d
  if [[ -n "${F[4]}" && -f "$marker" ]]; then
    d=$(<"$marker")
    [[ -d "$d" ]] && dir="$d"
  fi

  local label="$dir"
  if [[ "$label" == [a-zA-Z]:* || "$label" == '\\'* ]]; then
    label="${label//\\//}"
  fi
  while [[ "$label" == */ && "$label" != / ]]; do label="${label%/}"; done
  [[ "$label" != / ]] && label="${label##*/}"
  label="${label//[[:cntrl:]]/}"
  [[ -n "$label" ]] && parts+=($'\033[38;5;75m'"$label"$'\033[0m')

  local st L=() first b n
  if [[ -n "$dir" ]] && command -v git &>/dev/null && st=$(git --no-optional-locks -C "$dir" status -b --porcelain 2>/dev/null); then
    readarray -t L <<<"$st"
    first="${L[0]#\#\# }"
    n=$(( ${#L[@]} - 1 ))
    case "$first" in
      "HEAD (no branch)"*)   b=detached ;;
      "No commits yet on "*) b="${first#No commits yet on }" ;;
      "Initial commit on "*) b="${first#Initial commit on }" ;;
      *)                     b="${first%%...*}"; b="${b%% *}" ;;
    esac
    local g=$'\033[38;5;75m'"⎇ $b"$'\033[0m'
    (( n > 0 )) && g+=" ✱$n"
    parts+=("$g")
  fi

  local out="" p sep=$' \033[90m│\033[0m '
  for p in ${parts[@]+"${parts[@]}"}; do out+="${out:+$sep}$p"; done
  [[ -n "$out" ]] && printf '%s\n' "$out"
  return 0
}

if [[ -f "$_CFG/buddy-statusline-light" ]]; then
  render_light
  exit 0
fi

# ── Resolve primary statusline command ───────────────────────────────────────

resolve_primary() {
  if [[ -n "${BUDDY_PRIMARY_STATUSLINE:-}" ]]; then
    printf '%s' "$BUDDY_PRIMARY_STATUSLINE"
    return
  fi

  # Sibling statusline in the same checkout (buddy/scripts/ → ../..).
  # Tried before the plugin cache: statusline has no install record in
  # any profile, so CC's orphan sweep deletes its cache dir — which silently
  # dropped row 1 from an affected profile. Absent for cache installs
  # (cache/…/buddy/<ver>/), where the lookups below still apply.
  local checkout
  checkout="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." 2>/dev/null && pwd)"
  if [[ -n "$checkout" ]] && [[ -x "$checkout/statusline/bin/statusline.sh" ]]; then
    printf '%s' "$checkout/statusline/bin/statusline.sh"
    return
  fi

  local cfg="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
  local base="$cfg/plugins/cache/sdd-misc-plugins/statusline"
  # Glob returns versions alphabetically; sort -V picks the newest semver.
  # Without -V we'd silently pin to the oldest cached version forever.
  local candidate
  if [[ -d "$base" ]]; then
    candidate=$(ls -1 "$base" 2>/dev/null | sort -V | tail -1)
    if [[ -n "$candidate" ]] && [[ -x "$base/$candidate/bin/statusline.sh" ]]; then
      printf '%s' "$base/$candidate/bin/statusline.sh"
      return
    fi
  fi

  if [[ -x "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/statusline.sh" ]]; then
    printf '%s' "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/statusline.sh"
    return
  fi

  printf ''
}

# ── Render primary ───────────────────────────────────────────────────────────

_render_rate_limits_fallback() {
  # Minimal rate-limits line for when no primary statusline is installed.
  # Emits "5h <pct>%/7d <pct>%" with a leading "~" (dim) prefix when stale.
  # Reads used_percentage — the key both _merge_cache and CC's own stdin carry;
  # {utilization} and {remaining_pct} are accepted as legacy shapes.
  local stale
  stale=$(printf '%s' "$INPUT" | jq -r '.rate_limits_stale // false' 2>/dev/null)
  printf '%s' "$INPUT" | jq -r '
    .rate_limits as $r |
    if ($r == null) then empty
    else
      ($r.five_hour.used_percentage // $r.five_hour.utilization // (100 - ($r.five_hour.remaining_pct // 0))) as $h |
      ($r.seven_day.used_percentage // $r.seven_day.utilization // (100 - ($r.seven_day.remaining_pct // 0))) as $w |
      [$h, $w] | @tsv
    end
  ' 2>/dev/null | while IFS=$'\t' read -r h w; do
    [ -z "$h" ] && continue
    local prefix=""
    [ "$stale" = "true" ] && prefix=$'\033[90m~\033[0m'
    printf '%s\033[90m5h\033[0m %.0f%%\033[90m/\033[0m\033[90m7d\033[0m %.0f%%\n' "$prefix" "$h" "$w"
  done
}

if [[ ! -f "$_CFG/buddy-statusline-primary-off" ]]; then
  PRIMARY=$(resolve_primary)
  if [[ -n "$PRIMARY" ]]; then
    printf '%s' "$INPUT" | "$PRIMARY" 2>/dev/null || true
    echo
  else
    _render_rate_limits_fallback
  fi
fi

# ── Render buddy ─────────────────────────────────────────────────────────────

if [[ ! -f "$_CFG/buddy-statusline-self-off" ]]; then
  SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  command -v cygpath >/dev/null 2>&1 && SELF_DIR="$(cygpath -m "$SELF_DIR")"
  # Windows native Python is `python`, not `python3` — resolve once (no-op elsewhere).
  PYTHON="$(command -v python3 || command -v python || echo python3)"
  printf '%s' "$INPUT" | "$PYTHON" "$SELF_DIR/statusline.py" 2>/dev/null || true
fi

# ── Render caveman badge ──────────────────────────────────────────────────────

CAVEMAN_FLAG="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/.caveman-active"
if [[ -f "$CAVEMAN_FLAG" ]]; then
  CAVEMAN_MODE=$(cat "$CAVEMAN_FLAG" 2>/dev/null)
  if [[ "$CAVEMAN_MODE" == "full" ]] || [[ -z "$CAVEMAN_MODE" ]]; then
    printf ' \033[38;5;172m[CAVEMAN]\033[0m'
  else
    printf ' \033[38;5;172m[CAVEMAN:%s]\033[0m' \
      "$(echo "$CAVEMAN_MODE" | tr '[:lower:]' '[:upper:]')"
  fi
  echo
fi
