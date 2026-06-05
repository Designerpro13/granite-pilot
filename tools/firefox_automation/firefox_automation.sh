#!/bin/bash

# Firefox Automation Tool for OpenCode Agent
# Usage: ./firefox_automation.sh "[action]" "[params]"
# Actions: launch, history, open_urls

ACTION="${1:-launch}"
PARAMS="${2:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load central logger
source "$SCRIPT_DIR/../logger.sh"

log_action() {
    log_info "INFO" "firefox_automation" "$1"
}

# Find Firefox profile path
get_firefox_profile() {
    local profile_dir="$HOME/.mozilla/firefox"
    
    if [[ ! -d "$profile_dir" ]]; then
        echo "ERROR: Firefox not installed or profile not found"
        return 1
    fi
    
    # Find the default profile (usually ends with .default-release)
    local default_profile=$(ls -d "$profile_dir"/*.default* 2>/dev/null | head -1)
    
    if [[ -z "$default_profile" ]]; then
        echo "ERROR: Firefox profile not found in $profile_dir"
        return 1
    fi
    
    echo "$default_profile"
}

# Get recent sites from Firefox history
get_history() {
    local profile="$(get_firefox_profile)" || return 1
    local history_db="$profile/places.sqlite"
    
    if [[ ! -f "$history_db" ]]; then
        echo "ERROR: Firefox history database not found"
        return 1
    fi
    
    # Query most visited URLs (requires sqlite3)
    if ! command -v sqlite3 &> /dev/null; then
        echo "ERROR: sqlite3 not installed"
        return 1
    fi
    
    # FIX #3 + #7: query moz_places directly (faster), pass script via stdin
    sqlite3 "$history_db" << 'EOF'
.mode json
SELECT url, title, visit_count,
       datetime(last_visit_date/1000000, 'unixepoch') as last_visit
FROM moz_places
WHERE url LIKE 'http%'
  AND visit_count > 0
ORDER BY visit_count DESC
LIMIT 20;
EOF
}

# Launch Firefox
launch_firefox() {
    log_progress "INFO" "firefox_automation" "LAUNCHING Firefox"
    
    if ! command -v firefox &> /dev/null; then
        log_progress "ERROR" "firefox_automation" "Firefox not found in PATH"
        echo "ERROR: Firefox not installed or not in PATH"
        return 1
    fi
    
    firefox &
    local pid=$!
    log_progress "SUCCESS" "firefox_automation" "Firefox launched PID=$pid"
    log_action "Firefox launched with PID: $pid"
    echo $pid
}

# Open URLs in Firefox (new tabs or windows)
open_urls() {
    local urls="$1"
    
    if [[ -z "$urls" ]]; then
        echo "ERROR: No URLs provided"
        return 1
    fi
    
    log_progress "INFO" "firefox_automation" "OPENING_URLS count=$(echo "$urls" | wc -l)"
    log_action "Opening URLs in Firefox"
    
    # FIX #8: no sleep between URLs, xdg-open handles rapid calls
    if pgrep -x "firefox" > /dev/null; then
        while IFS= read -r url; do
            firefox "$url" 2>/dev/null &
        done <<< "$urls"
        log_action "Opened URLs in existing Firefox instance"
    else
        local first_url=$(echo "$urls" | head -1)
        firefox "$first_url" &
        sleep 2  # wait for Firefox startup only once
        while IFS= read -r url; do
            [[ -z "$url" || "$url" == "$first_url" ]] && continue
            firefox "$url" 2>/dev/null &
        done <<< "$urls"
        log_action "Launched Firefox and opened multiple URLs"
    fi
}

# Main handler
case "$ACTION" in
    launch)
        launch_firefox
        ;;
    history)
        get_history
        ;;
    open_urls)
        open_urls "$PARAMS"
        ;;
    *)
        echo "ERROR: Unknown action '$ACTION'"
        echo "Valid actions: launch, history, open_urls"
        exit 1
        ;;
esac
