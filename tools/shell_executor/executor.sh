#!/bin/bash

# Shell Executor for OpenCode Agent
# Usage: ./executor.sh "<command>" "[approval_mode]"
# Modes: logged (default), approved (whitelist only), interactive (ask user)

COMMAND="$1"
APPROVAL_MODE="${2:-logged}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APPROVED_CMDS_FILE="$SCRIPT_DIR/approved_commands.json"

# Load central logger
source "$SCRIPT_DIR/../logger.sh"

# Validate inputs
if [[ -z "$COMMAND" ]]; then
    echo "ERROR: No command provided"
    exit 1
fi

if [[ ! -f "$APPROVED_CMDS_FILE" ]]; then
    echo "ERROR: approved_commands.json not found at $APPROVED_CMDS_FILE"
    exit 1
fi

# Helper: Check if command is in JSON array
command_in_list() {
    local cmd="$1"
    local list_name="$2"
    
    if ! command -v jq &> /dev/null; then
        echo "ERROR: jq not installed. Run: sudo apt install jq"
        return 1
    fi
    
    jq -r ".${list_name}[]" "$APPROVED_CMDS_FILE" 2>/dev/null | grep -q "^${cmd}$"
}

# Helper: Extract base command (first word/token)
get_base_command() {
    echo "$1" | awk '{print $1}' | xargs basename 2>/dev/null || echo "$1"
}

# FIX #1: Reject shell metacharacters to prevent command injection via eval
contains_metacharacters() {
    [[ "$1" =~ [';|&$`(){}\\<>'] ]]
}

# Safe execution: no eval, use bash -c with controlled input
safe_exec() {
    local cmd="$1"
    if output=$(bash -c "$cmd" 2>&1); then
        EXIT_CODE=0
        echo "$output"
    else
        EXIT_CODE=$?
        echo "$output" >&2
    fi
}

# Main execution logic
BASE_CMD=$(get_base_command "$COMMAND")
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

# FIX #1: Block commands with shell metacharacters
if contains_metacharacters "$COMMAND"; then
    echo "ERROR: Command contains shell metacharacters (;|&\$\`). Use simple commands only."
    log_security "WARN" "shell_executor" "METACHAR_REJECTED: $COMMAND"
    exit 1
fi

# Check if blocked
if command_in_list "$BASE_CMD" "blocked"; then
    echo "ERROR: Command '$BASE_CMD' is blocked for security reasons"
    log_security "WARN" "shell_executor" "BLOCKED: $COMMAND"
    exit 1
fi

# Execute based on mode
case "$APPROVAL_MODE" in
    logged)
        log_progress "INFO" "shell_executor" "EXECUTING: $COMMAND"
        log_info     "INFO" "shell_executor" "mode=logged cmd=$COMMAND"
        safe_exec "$COMMAND"
        log_progress "INFO" "shell_executor" "EXIT_CODE=$EXIT_CODE cmd=$COMMAND"
        exit $EXIT_CODE
        ;;

    approved)
        if command_in_list "$BASE_CMD" "safe_commands"; then
            log_progress "INFO" "shell_executor" "EXECUTING (approved): $COMMAND"
            log_info     "INFO" "shell_executor" "mode=approved cmd=$COMMAND"
            safe_exec "$COMMAND"
            log_progress "INFO" "shell_executor" "EXIT_CODE=$EXIT_CODE cmd=$COMMAND"
            exit $EXIT_CODE
        else
            echo "WARN: Command '$BASE_CMD' not in whitelist. Skipping in approved mode."
            log_security "WARN" "shell_executor" "WHITELIST_REJECTED: $COMMAND"
            log_progress "WARN" "shell_executor" "SKIPPED (not whitelisted): $COMMAND"
            exit 2
        fi
        ;;

    interactive)
        log_info "INFO" "shell_executor" "AWAITING_APPROVAL: $COMMAND"
        read -p "Execute: $COMMAND? (y/n): " -n 1 -r
        echo

        if [[ $REPLY =~ ^[Yy]$ ]]; then
            safe_exec "$COMMAND"
            log_progress "INFO" "shell_executor" "USER_APPROVED EXIT=$EXIT_CODE: $COMMAND"
            exit $EXIT_CODE
        else
            log_security "INFO" "shell_executor" "USER_REJECTED: $COMMAND"
            log_progress "INFO" "shell_executor" "CANCELLED by user: $COMMAND"
            exit 1
        fi
        ;;
        
    *)
        echo "ERROR: Unknown approval mode: $APPROVAL_MODE"
        echo "Valid modes: logged, approved, interactive"
        exit 1
        ;;
esac
