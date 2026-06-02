#!/bin/bash

# Central Logger for OpenCode Agent
# Usage: source logger.sh OR ./logger.sh <level> <category> <message>
#
# Levels:   INFO | WARN | ERROR | SUCCESS
# Categories: PROGRESS | SECURITY | GENERAL

LOG_DIR="$HOME/.opencode-agent/logs"
PROGRESS_LOG="$LOG_DIR/progress.log"
SECURITY_LOG="$LOG_DIR/security.log"
GENERAL_LOG="$LOG_DIR/general.log"

mkdir -p "$LOG_DIR"

_write_log() {
    local file="$1"
    local level="$2"
    local source="$3"
    local message="$4"
    local ts
    ts=$(date '+%Y-%m-%d %H:%M:%S')
    printf "[%s] [%-7s] [%s] %s\n" "$ts" "$level" "$source" "$message" >> "$file"
}

log_progress() {
    # Production progress: task starts, completions, failures
    # Usage: log_progress <level> <source> <message>
    _write_log "$PROGRESS_LOG" "$1" "$2" "$3"
}

log_security() {
    # Security events: blocked commands, rejections, audit findings, fixes
    # Usage: log_security <level> <source> <message>
    _write_log "$SECURITY_LOG" "$1" "$2" "$3"
    # Security events also echo to terminal
    echo "[SECURITY] [$1] $3" >&2
}

log_info() {
    # General/informational: tool calls, results, debug info
    # Usage: log_info <level> <source> <message>
    _write_log "$GENERAL_LOG" "$1" "$2" "$3"
}

# Direct CLI usage: logger.sh <level> <category> <source> <message>
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    LEVEL="${1:-INFO}"
    CATEGORY="${2:-GENERAL}"
    SOURCE="${3:-unknown}"
    MESSAGE="${4:-}"

    case "$CATEGORY" in
        PROGRESS) log_progress "$LEVEL" "$SOURCE" "$MESSAGE" ;;
        SECURITY) log_security "$LEVEL" "$SOURCE" "$MESSAGE" ;;
        GENERAL)  log_info     "$LEVEL" "$SOURCE" "$MESSAGE" ;;
        *)
            echo "ERROR: Unknown category '$CATEGORY'. Use: PROGRESS | SECURITY | GENERAL"
            exit 1
            ;;
    esac
fi
