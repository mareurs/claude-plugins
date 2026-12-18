#!/usr/bin/env bash
# statusline v1.0.3
# Claude Code status line — informative single-line display
# Reads JSON from stdin, outputs ANSI-colored status line to stdout

# No set -e: status line should degrade gracefully, not crash
export LC_NUMERIC=C

# -- Check jq --
if ! command -v jq &>/dev/null; then
  echo -e "\033[31m[statusline: jq not installed — run: sudo apt install jq]\033[0m"
  exit 0
fi

# -- Read stdin --
input=$(cat)

# -- Extract fields with NUL separators so paths can contain newlines --
readarray -d '' -t F < <(printf '%s' "$input" | jq -j '[
  (.model.display_name // ""),
  (.context_window.used_percentage // ""),
  (.context_window.current_usage // null
    | if type == "object"
      then ((.input_tokens // 0) + (.cache_creation_input_tokens // 0) + (.cache_read_input_tokens // 0))
      else "" end),
  (.rate_limits.five_hour.used_percentage // ""),
  (.rate_limits.five_hour.resets_at // ""),
  (.rate_limits.seven_day.used_percentage // ""),
  (.rate_limits.seven_day.resets_at // ""),
  (.rate_limits.scoped // [] | map(.model + "=" + (.pct|tostring)) | join(";")),
  (.cost.total_duration_ms // 0),
  (.cost.total_lines_added // 0),
  (.cost.total_lines_removed // 0),
  (.agent.name // ""),
  ((try .workspace.git_worktree.name) // .workspace.git_worktree // ""),
  ((try .workspace.git_worktree.branch) // ""),
  (if .rate_limits_stale == true then "true" else "false" end),
  (.session_id // ""),
  (.effort.level // ""),
  ([.workspace.current_dir, .cwd, .workspace.project_dir] | map(select(type == "string" and length > 0)) | first // ""),
  "END"
][] | tostring | gsub("\u0000"; "") + "\u0000"' 2>/dev/null)

# Bail if jq produced insufficient output
[[ "${F[18]:-}" == END ]] || exit 0

MODEL="${F[0]}"
CTX_PCT="${F[1]}"
CTX_USED="${F[2]}"
RATE_5H="${F[3]}"
RATE_5H_RESET="${F[4]}"
RATE_7D="${F[5]}"
RATE_7D_RESET="${F[6]}"
RATE_SCOPED="${F[7]}"
DURATION_MS="${F[8]}"
LINES_ADD="${F[9]}"
LINES_DEL="${F[10]}"
AGENT_NAME="${F[11]}"
WT_NAME="${F[12]}"
WT_BRANCH="${F[13]}"
RATE_STALE="${F[14]}"
SESSION_ID="${F[15]}"
EFFORT="${F[16]}"   # absent for models without an effort setting
WORK_DIR="${F[17]}"

# -- ANSI codes --
RST='\033[0m'
DIM='\033[90m'
WHITE='\033[97m'
BLUE='\033[38;5;75m'
CYAN='\033[36m'
GREEN='\033[32m'
RED='\033[31m'
MODEL_BG='\033[48;5;53m\033[38;5;177m'
EFFORT_FG='\033[38;5;225m'   # lighter than the model name, same badge background
AGENT_BG='\033[48;5;24m\033[38;5;75m'

# -- Truncate float to int --
int_pct() { local v=${1%.*}; echo "${v:-0}"; }

# -- Color threshold function --
color_pct() {
  local pct=$(int_pct "${1:-0}")
  if   (( pct >= 90 )); then printf '\033[31m'
  elif (( pct >= 70 )); then printf '\033[38;5;208m'
  elif (( pct >= 50 )); then printf '\033[33m'
  else                       printf '\033[32m'
  fi
}

# -- Format duration --
format_duration() {
  local ms=${1:-0}
  ms=${ms%.*}
  local secs=$(( ms / 1000 ))
  if (( secs < 60 )); then
    printf '%ds' "$secs"
  elif (( secs < 3600 )); then
    printf '%dm%ds' "$(( secs / 60 ))" "$(( secs % 60 ))"
  else
    printf '%dh%dm' "$(( secs / 3600 ))" "$(( (secs % 3600) / 60 ))"
  fi
}

# -- Format cache tokens in k units --
format_k() {
  local val=${1:-0}
  if [[ -z "$val" || "$val" == "0" ]]; then
    printf '0k'
    return
  fi
  if (( val >= 10000 )); then
    printf '%dk' "$(( val / 1000 ))"
  else
    local tenth=$(( (val * 10) / 1000 ))
    local whole=$(( tenth / 10 ))
    local frac=$(( tenth % 10 ))
    printf '%d.%dk' "$whole" "$frac"
  fi
}

# -- Format time remaining from unix timestamp --
format_remaining() {
  local reset_at=${1:-0}
  [[ -z "$reset_at" || "$reset_at" == "0" ]] && return
  local now=$(date +%s)
  local diff=$(( reset_at - now ))
  (( diff <= 0 )) && { printf 'now'; return; }
  local days=$(( diff / 86400 ))
  local hours=$(( (diff % 86400) / 3600 ))
  if (( days > 0 )); then
    printf '%dd%dh' "$days" "$hours"
  elif (( hours > 0 )); then
    printf '%dh' "$hours"
  else
    printf '%dm' "$(( diff / 60 ))"
  fi
}

# -- Separator --
SEP=" \\033[90m|\\033[0m "

# -- Build output --
out=""

# Model badge
# Effort rides inside the badge, after the model name; nothing when the field is absent.
effort_sfx=""
[[ -n "$EFFORT" ]] && effort_sfx=" ${EFFORT_FG}· ${EFFORT}"
if [[ -n "$MODEL" ]]; then
  out+="${MODEL_BG} ${MODEL}${effort_sfx} ${RST}"
else
  out+="${MODEL_BG} --${effort_sfx} ${RST}"
fi

# Agent badge (conditional)
if [[ -n "$AGENT_NAME" ]]; then
  out+=" ${AGENT_BG} ${AGENT_NAME} ${RST}"
fi

# Context %
out+="${SEP}"
if [[ -n "$CTX_PCT" ]]; then
  ctx_int=$(int_pct "$CTX_PCT")
  c=$(color_pct "$ctx_int")
  out+="${DIM}ctx${RST} ${c}${ctx_int}%${RST}"
  # Tokens come from current_usage. CC computes used_percentage against the
  # effective (auto-compact) window but reports the model's full window as
  # context_window_size, so size × percent overstates the count.
  if [[ -n "$CTX_USED" && "$CTX_USED" != "0" ]]; then
    out+="${DIM}($(format_k "$CTX_USED"))${RST}"
  fi
else
  out+="${DIM}ctx --${RST}"
fi

# Rate limits
rate_seg=""
if [[ -n "$RATE_5H" ]] || [[ -n "$RATE_7D" ]]; then
  if [[ "$RATE_STALE" == "true" ]]; then
    stale_pfx="${DIM}~${RST}"
  else
    stale_pfx=""
  fi
fi
if [[ -n "$RATE_5H" ]]; then
  r5_int=$(int_pct "$RATE_5H")
  c=$(color_pct "$r5_int")
  r5_remain=$(format_remaining "$RATE_5H_RESET")
  rate_seg+="${DIM}5h${RST} ${stale_pfx}${c}${r5_int}%${RST}"
  if [[ -n "$r5_remain" ]]; then
    rate_seg+="${DIM}(${r5_remain})${RST}"
  fi
fi
if [[ -n "$RATE_5H" && -n "$RATE_7D" ]]; then
  rate_seg+="${DIM}/${RST}"
fi
if [[ -n "$RATE_7D" ]]; then
  r7_int=$(int_pct "$RATE_7D")
  c=$(color_pct "$r7_int")
  r7_remain=$(format_remaining "$RATE_7D_RESET")
  rate_seg+="${DIM}7d${RST} ${stale_pfx}${c}${r7_int}%${RST}"
  if [[ -n "$r7_remain" ]]; then
    rate_seg+="${DIM}(${r7_remain})${RST}"
  fi
fi
# Scoped per-model weekly limits (Sonnet → 7dS, Opus → 7dO, …) — only the ones
# /api/oauth/usage reports for this plan. Format: "Model=pct;Model=pct".
if [[ -n "$RATE_SCOPED" ]]; then
  IFS=';' read -ra _scoped <<< "$RATE_SCOPED"
  for _s in "${_scoped[@]}"; do
    _model="${_s%%=*}"; _pct="${_s##*=}"
    [[ -z "$_model" || -z "$_pct" ]] && continue
    _init=$(printf '%s' "${_model:0:1}" | tr '[:lower:]' '[:upper:]')
    _spi=$(int_pct "$_pct")
    c=$(color_pct "$_spi")
    rate_seg+="${DIM}/${RST}${DIM}7d${_init}${RST} ${stale_pfx}${c}${_spi}%${RST}"
  done
fi
if [[ -n "$rate_seg" ]]; then
  out+="${SEP}${rate_seg}"
fi

# Directory and Git branch / worktree
cs_path=""
if [[ -z "$WT_NAME" && -n "$SESSION_ID" ]]; then
  # A Codescout workspace switch can move the session without changing stdin cwd.
  _cs_marker="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/codescout-active/$SESSION_ID"
  if [[ -f "$_cs_marker" ]]; then
    _cs_path=$(<"$_cs_marker")
    [[ -d "$_cs_path" ]] && cs_path="$_cs_path"
  fi
fi

dir="${cs_path:-$WORK_DIR}"
label="$dir"
if [[ "$label" == [a-zA-Z]:* || "$label" == '\\'* ]]; then
  label="${label//\\//}"
fi
while [[ "$label" == */ && "$label" != / ]]; do label="${label%/}"; done
[[ "$label" != / ]] && label="${label##*/}"
label="${label//[[:cntrl:]]/}"
if [[ -n "$label" && "$label" != "$WT_NAME" ]]; then
  out+="${SEP}${BLUE}${label//\\/\\\\}${RST}"
fi

out+="${SEP}"
if [[ -n "$WT_NAME" ]]; then
  out+="${CYAN}wt:${RST}${BLUE}${WT_NAME}${RST}"
else
  cs_branch=""
  if [[ -n "$cs_path" ]]; then
    cs_branch=$(git -C "$cs_path" branch --show-current 2>/dev/null || true)
  fi

  if [[ -n "$cs_branch" ]]; then
    out+="${DIM}cs:${RST}${BLUE}${cs_branch}${RST}"
  else
    git_dir="${dir:-$PWD}"
    branch=$(git -C "$git_dir" branch --show-current 2>/dev/null || true)
    if [[ -n "$branch" ]]; then
      out+="${BLUE}${branch}${RST}"
      wt_count=$(git -C "$git_dir" worktree list --porcelain 2>/dev/null | grep -c '^worktree ')
      if [[ "$wt_count" -gt 1 ]]; then
        out+="${DIM}·${wt_count}wt${RST}"
      fi
    else
      out+="${DIM}--${RST}"
    fi
  fi
fi

# Lines +/-
out+="${SEP}${GREEN}+${LINES_ADD}${RST} ${RED}-${LINES_DEL}${RST}"

# Right side
right=""

# Cache stats and $ cost removed: cache tokens are noise, and $ cost is a
# meaningless API-equivalent estimate on a subscription.

# Duration
dur=$(format_duration "$DURATION_MS")
right+="${DIM}${dur}${RST}"

# Use the profile directory's basename for the badge.
_cfg="${CLAUDE_CONFIG_DIR:-}"
while [[ "$_cfg" == */ ]]; do _cfg="${_cfg%/}"; done
_profile="${_cfg##*/}"
case "$_profile" in
  .claude) right+="${SEP}${MODEL_BG} claude ${RST}" ;;
  .claude-?*)
    _label="${_profile#.claude-}"
    right+="${SEP}${AGENT_BG} ${_label//[^[:alnum:]_.-]/_} ${RST}"
    ;;
esac

# Final output
echo -e "${out}    ${right}"
