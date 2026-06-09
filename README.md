# OpenCode Autonomous Desktop Agent

A local-first autonomous desktop agent powered by **IBM Granite 4.1 8B** (or any model powered by Ollama) and **OpenCode**. Automates day-to-day desktop tasks — shell commands, browser control, app launching — entirely on-device with no data leaving the machine.

**min Hardware target:** 4-core CPU, 16 GB RAM, Linux 
**Model:** `granite4.1:8b-instruct-q5_k_m` via Ollama

---

## Tools

### Shell Executor (`tools/shell_executor/`)
Execute shell commands with tiered safety controls.

| Mode | Behaviour |
|------|-----------|
| `logged` | Run and log (default) |
| `approved` | Whitelist-only execution |
| `interactive` | Prompt user before running |

Blocked commands, metacharacter injection, and non-whitelisted operations are rejected and logged.

### Firefox Automation (`tools/firefox_automation/`)
Automate Firefox from the agent:
- Launch Firefox
- Read browsing history (SQLite)
- Open a list of URLs as tabs
- Restore a daily sites list (`daily_sites.json`)
- Get most-visited sites

---

## Stack

| Component | Role |
|-----------|------|
| [Ollama](https://ollama.com) | Local LLM inference |
| IBM Granite 4.1 8B (Q5_K_M) | Agent model |
| [OpenCode](https://github.com/opencode-ai/opencode) | Agent runtime |
| TypeScript | Tool logic |
| Bash | Low-level execution layer |

---

## Project Status

| # | Task | Status |
|---|------|--------|
| 1 | Environment setup | ✅ Done |
| 2 | Install Ollama + Granite model | ✅ Done |
| 3 | Shell Executor tool | ✅ Done |
| 4 | Firefox Automation tool | ✅ Done |
| 5 | App Launcher tool | ⏳ Pending |
| 6 | End-to-end automation workflow | ⏳ Pending |
| 7 | Performance benchmarking | ⏳ Pending |
| 8 | Firefox Extension (Phase 2) | ⏳ Pending |

---

## Security

All tools are audited for:
- Command injection prevention
- Safe subprocess execution (`spawnSync` over `exec`)
- SQLite query injection prevention
- Blocked command enforcement
- Full audit logging

See [`SECOPS.md`](./SECOPS.md) for the full security audit log.

---

## Logs

- [`DEV_LOG.md`](./DEV_LOG.md) — Session-by-session development log
- `tools/logger.ts` / `tools/logger.sh` — Shared structured logging (INFO, SECURITY, PROGRESS)
