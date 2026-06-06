# Firefox Automation Tool

Automate Firefox: launch browser, read history, open multiple tabs, manage daily sites.

## Files

- **daily_sites.json** - Configuration of frequently visited sites
- **firefox_automation.sh** - Bash implementation
- **firefox_automation.ts** - TypeScript wrapper for OpenCode

## Setup

### Dependencies
```bash
# sqlite3 required for reading Firefox history
sudo apt install -y sqlite3

# macOS
sudo brew install sqlite3
```

### Make script executable
```bash
chmod +x ~/opencode-agent/tools/firefox_automation/firefox_automation.sh
```

### Configure Daily Sites
Edit `daily_sites.json` to customize which sites open when agent restores daily tabs:

```json
{
  "frequentSites": [
    {"name": "GitHub", "url": "https://github.com"},
    {"name": "Stack Overflow", "url": "https://stackoverflow.com"}
  ]
}
```

## Usage

### Launch Firefox
```bash
bash ~/opencode-agent/tools/firefox_automation/firefox_automation.sh launch
```

### Get Browser History
```bash
bash ~/opencode-agent/tools/firefox_automation/firefox_automation.sh history
```

Returns last 20 visited URLs with title, visit count, and last visit time.

### Open Multiple URLs
```bash
urls="https://github.com
https://stackoverflow.com
https://developer.mozilla.org"

bash ~/opencode-agent/tools/firefox_automation/firefox_automation.sh open_urls "$urls"
```

## OpenCode Integration

Once registered, agents can call:

```
Agent: "Open my daily websites"
→ OpenCode calls: firefox_automation(action="restore_daily")
→ Firefox launches with configured sites in tabs
```

## Actions Available

| Action | Description | Output |
|--------|-------------|--------|
| `launch` | Open Firefox browser | Firefox process launches |
| `history` | Get browser history (last 20 URLs) | JSON array of URLs with metadata |
| `open_urls` | Open array of URLs in tabs | Number of URLs opened |
| `frequent_sites` | Get configured daily sites | JSON array from daily_sites.json |
| `restore_daily` | Launch Firefox + open daily sites | Combined launch + open action |

## Data Retrieved from History

Each history entry includes:
- `url` - The webpage URL
- `title` - Page title
- `visit_count` - Number of visits
- `last_visit` - Last visit timestamp

Example output:
```json
[
  {
    "url": "https://github.com",
    "title": "GitHub",
    "visit_count": 156,
    "last_visit": "2026-06-05 22:10:30"
  },
  {
    "url": "https://stackoverflow.com",
    "title": "Stack Overflow",
    "visit_count": 89,
    "last_visit": "2026-06-05 20:15:45"
  }
]
```

## Logging

All actions logged to `~/.opencode-agent/firefox.log`:

```
[2026-06-05 22:40:15] Launching Firefox
[2026-06-05 22:40:15] Firefox launched with PID: 12345
[2026-06-05 22:40:18] Opening URLs in Firefox
```

## Troubleshooting

### `sqlite3: command not found`
```bash
sudo apt install -y sqlite3
```

### `Firefox not installed or not in PATH`
Install Firefox or add to PATH

### History database locked
Firefox may have history DB open. Close Firefox and retry.

### No history retrieved
Check Firefox profile exists at `~/.mozilla/firefox/`

## Security Notes

- Tool reads Firefox SQLite history database (local file access)
- Launches Firefox as current user
- No data leaves your machine (all local operations)
