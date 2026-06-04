# Shell Executor Tool

Safe, auditable shell command executor for OpenCode agents with approval controls and comprehensive logging.

## Files

- **approved_commands.json** - Whitelist/blacklist configuration
- **executor.sh** - Bash script that handles command execution and safety checks
- **shell_executor.ts** - TypeScript wrapper for OpenCode tool registration

## Setup

### 1. Install Dependencies
```bash
# jq is required for JSON parsing in executor.sh
sudo apt install -y jq

# macOS
sudo brew install jq
```

### 2. Make Script Executable
```bash
chmod +x ~/opencode-agent/tools/shell_executor/executor.sh
```

## Testing

### Test Safe Command (no approval needed)
```bash
bash ~/opencode-agent/tools/shell_executor/executor.sh "ls -la" "logged"
```

### Test System Info Commands
```bash
bash ~/opencode-agent/tools/shell_executor/executor.sh "ps aux" "logged"
bash ~/opencode-agent/tools/shell_executor/executor.sh "df -h" "logged"
bash ~/opencode-agent/tools/shell_executor/executor.sh "whoami" "logged"
```

### Test Approval Modes
```bash
# Safe mode: only whitelisted commands execute
bash ~/opencode-agent/tools/shell_executor/executor.sh "ls" "approved"

# Logged mode: execute and log (default)
bash ~/opencode-agent/tools/shell_executor/executor.sh "pwd" "logged"

# Interactive mode: ask user before executing
bash ~/opencode-agent/tools/shell_executor/executor.sh "echo 'test'" "interactive"
```

### View Execution Log
```bash
cat ~/.opencode-agent/execution_log.txt
```

## Command Categories

### ✅ Safe Commands (auto-execute)
- System info: `ls`, `ps`, `df`, `du`, `whoami`, `date`, `uname`
- File tools: `find`, `grep`, `cat`, `wc`, `head`, `tail`, `file`, `stat`
- Utilities: `which`, `printenv`, `echo`

### ⚠️ Approval Required
- App launching: `firefox`, `xdg-open`, `open`
- Package managers: `apt`, `brew`, `pip`, `npm`
- File operations: `rm`, `mv`, `cp`, `chmod`
- Version control: `git`
- Other: `docker`

### 🚫 Blocked (always denied)
- `sudo`, `reboot`, `shutdown`, `halt`, `poweroff`, `rm -rf /`, `dd`, `mkfs`

## OpenCode Integration

Once registered with OpenCode, agents can call this tool:

```
Agent: "Check available disk space"
→ OpenCode calls: shell_executor(command="df -h", approvalMode="logged")
→ Output: [disk usage information]
```

## Logging

All executions are logged to `~/.opencode-agent/execution_log.txt` with:
- Timestamp
- Command executed
- Execution mode
- Exit code

Example log:
```
[2026-06-05 22:35:10] EXECUTING (logged): ls -la
[2026-06-05 22:35:10] EXIT_CODE: 0
[2026-06-05 22:35:15] REJECTED (approved): firefox - not whitelisted
[2026-06-05 22:35:20] REQUESTING APPROVAL: rm -rf /tmp/test
```

## Security Notes

- **Blocked commands** are never executed, regardless of mode
- **Interactive mode** requires explicit user confirmation
- **Approved mode** only runs pre-whitelisted commands
- All executions are logged for audit trail
- Subprocess execution uses `spawnSync` with timeout (30s) to prevent hangs

## Adding Custom Commands

Edit `approved_commands.json` to whitelist additional commands:

```json
{
  "safe_commands": [
    "mycommand"
  ]
}
```

## Troubleshooting

### `jq: command not found`
```bash
sudo apt install -y jq
```

### Script not executable
```bash
chmod +x ~/opencode-agent/tools/shell_executor/executor.sh
```

### Command blocked unexpectedly
Check `approved_commands.json` whitelist/blacklist and logs.
