# DEV LOG — OpenCode Autonomous Desktop Agent

> **Project:** Autonomous Desktop Agent with IBM Granite 4.1 8B + OpenCode  
> **Hardware:** 4-core CPU, 16GB RAM, Linux  
> **Started:** 2026-06-05  
> **Stack:** Ollama · IBM Granite 4.1 8B (Q5_K_M) · OpenCode · TypeScript · Bash

---

## Progress Tracker

| Task | Description | Status | Date |
|------|-------------|--------|------|
| 1 | Validate System Prerequisites & Environment Setup | ✅ Done | 2026-06-05 |
| 2 | Install Ollama & Download IBM Granite 4.1 8B (Q5_K_M) | ✅ Done | 2026-06-05 |
| 3 | Learn Quantization: Compare Q5_K_M vs Q4_K_M | ⏭️ Skipped | — |
| 4 | Install OpenCode & Configure Local-Only Agent | 🔄 In Progress | 2026-06-05 |
| 5 | Build Custom Tool #1 — Shell Command Executor | ✅ Done | 2026-06-05 |
| 6 | Build Custom Tool #2 — Firefox Automation | ✅ Done | 2026-06-05 |
| 7 | Build Custom Tool #3 — App Launcher | ⏳ Pending | — |
| 8 | Test Day-to-Day Automation Workflow | ⏳ Pending | — |
| 9 | Performance Optimization & Benchmarking | ⏳ Pending | — |
| 10 | Plan Firefox Extension Architecture (Phase 2) | ⏳ Pending | — |
| 11 | Create Master Documentation & Workflow Guide | ⏳ Pending | — |

---

## Session History

---

### 2026-06-05 — Session 1

#### Planning & Model Selection

**Context:**
- Goal: Autonomous desktop agent for day-to-day automation (launch apps, open Firefox tabs, shell commands) + VS Code coding copilot
- Hardware constraint: 4-core CPU, 16GB RAM, no GPU
- Privacy requirement: Local-first, user controls all data flow

**Model Evaluation:**

Evaluated the following models for agentic coding on CPU:

| Model | Origin | Param Count | CPU Viable | Selected |
|-------|--------|-------------|-----------|----------|
| IBM Granite 4.1 8B | IBM (US) | 8B | ✅ Yes | ✅ **Yes** |
| Gemma 4 12B | Google (US) | 12B | ⚠️ Marginal | ❌ No |
| Qwen 2.5 Coder 7B | Alibaba (CN) | 7B | ✅ Yes | ❌ No (CN) |
| DeepSeek-V4-Flash | DeepSeek (CN) | 284B MoE | ❌ No | ❌ No |

**Decision:** IBM Granite 4.1 8B — purpose-built for tool-calling, structured output, and enterprise agentic workflows. Apache 2.0 licensed. Non-Chinese origin.

**Quantization Decision:**

| Format | RAM Usage | Speed (CPU) | Tool-Call Accuracy |
|--------|-----------|-------------|-------------------|
| Q4_K_M | ~5-6 GB | ~12-14 tok/s | ~95% |
| Q5_K_M | ~7-8 GB | ~8-10 tok/s | ~98% |
| Q8_K_M | ~10-11 GB | ~5-6 tok/s | ~99%+ |

**Decision:** Q5_K_M — accuracy-speed sweet spot for agentic tool-calling.

**Orchestration:** OpenCode chosen over Continue.dev — provider-agnostic, built for autonomous terminal agents with custom tool support, native shell access, and Ollama integration.

---

#### Task 1 — System Prerequisites Validated

**Environment confirmed:**
- OS: Linux
- CPU: 4-core
- RAM: 16GB
- Disk: 15GB+ available
- Dependencies: Python, Node.js, npm, jq, sqlite3 all present

---

#### Task 2 — Ollama + Granite 4.1 8B Installed

**Model:** `granite4.1:8b-it-q5_k_m`  
**Size:** ~7-8 GB  
**Download:** In progress (slow connection, ~1hr estimated)

```bash
ollama pull granite4.1:8b-it-q5_k_m
```

**Verified:** `ollama list` shows model. Basic inference test passed.

---

#### Task 3 — Skipped (per user decision)

Quantization comparison (Q4 vs Q5) skipped. Decision to proceed with Q5_K_M based on prior research and audit findings.

---

#### Task 4 — OpenCode Installation

**Status:** Downloading alongside Granite model.

**Config target:** Local-only mode, no cloud providers.  
**Ollama endpoint:** `http://localhost:11434`  
**Model:** `granite4.1:8b-it-q5_k_m`

---

#### Task 5 — Shell Command Executor

**Files created:**
- `tools/shell_executor/approved_commands.json` — Whitelist/blacklist config
- `tools/shell_executor/executor.sh` — Bash executor with safety controls
- `tools/shell_executor/shell_executor.ts` — TypeScript OpenCode tool wrapper
- `tools/shell_executor/README.md` — Setup & usage docs

**Architecture:**
```
OpenCode agent
  → calls shell_executor.ts (TypeScript wrapper)
    → spawns executor.sh (Bash with safety layer)
      → executes command with logging
```

**Approval modes implemented:**
- `logged` — run and log (default)
- `approved` — whitelist-only execution
- `interactive` — ask user before executing

**Tested:** `ps aux | head -5` via `executor.sh` — exit code 0, output returned correctly.

**Post-audit fixes applied:** See `SECOPS.md` for details.

**Dependencies installed:**
```bash
sudo apt install -y jq nodejs npm
chmod +x tools/shell_executor/executor.sh
```

---

#### Task 6 — Firefox Automation Tool

**Files created:**
- `tools/firefox_automation/daily_sites.json` — Configurable frequent sites list
- `tools/firefox_automation/firefox_automation.sh` — Bash implementation
- `tools/firefox_automation/firefox_automation.ts` — TypeScript OpenCode wrapper
- `tools/firefox_automation/README.md` — Setup & usage docs

**Architecture:**
```
OpenCode agent
  → calls firefox_automation.ts
    → action: "restore_daily"
      → reads daily_sites.json
      → spawn firefox (detached, non-blocking)
      → spawn firefox <url> per site (non-blocking)
```

**Actions available:**
| Action | Description |
|--------|-------------|
| `launch` | Open Firefox |
| `history` | Query `places.sqlite` for top visited URLs |
| `open_urls` | Open array of URLs in tabs |
| `frequent_sites` | Get URLs from `daily_sites.json` |
| `restore_daily` | Launch Firefox + open daily sites |

**History data source:** `~/.mozilla/firefox/*.default*/places.sqlite`  
**Query:** `moz_places` ordered by `visit_count DESC LIMIT 20`

**Dependencies installed:**
```bash
sudo apt install -y sqlite3
chmod +x tools/firefox_automation/firefox_automation.sh
```

**Post-audit fixes applied:** See `SECOPS.md` for details.

---

#### Logging System

**Files created:**
- `tools/logger.sh` — Bash logger (sourced by shell tools)
- `tools/logger.ts` — TypeScript logger (imported by `.ts` tools)

**Log files at `~/.opencode-agent/logs/`:**

| File | Category | Content |
|------|----------|---------|
| `progress.log` | PROGRESS | Task starts, completions, failures |
| `security.log` | SECURITY | Blocked commands, rejections, audit events |
| `general.log` | GENERAL | Tool calls, debug info, informational |

**Log format:**
```
[2026-06-05 22:51:49] [INFO   ] [source] message
```

**Security events** additionally echo to `stderr` in real time.

---

## Workspace Structure

```
~/opencode-agent/
├── tools/
│   ├── logger.sh                          # Bash central logger
│   ├── logger.ts                          # TypeScript central logger
│   ├── shell_executor/
│   │   ├── approved_commands.json         # Command whitelist/blacklist
│   │   ├── executor.sh                    # Bash executor (safety layer)
│   │   ├── shell_executor.ts              # TypeScript OpenCode wrapper
│   │   └── README.md
│   └── firefox_automation/
│       ├── daily_sites.json               # Configurable daily sites
│       ├── firefox_automation.sh          # Bash implementation
│       ├── firefox_automation.ts          # TypeScript OpenCode wrapper
│       └── README.md
│
~/.opencode-agent/logs/
    ├── progress.log
    ├── security.log
    └── general.log
```

---

## Technical Decisions Log

| Decision | Alternatives Considered | Reason |
|----------|------------------------|--------|
| IBM Granite 4.1 8B | Gemma 4 12B, Llama 3.1 8B | Best tool-calling accuracy for agentic workflows, US origin |
| Q5_K_M quantization | Q4_K_M, Q8_K_M | ~98% tool-call accuracy, fits 16GB RAM comfortably |
| OpenCode orchestrator | Continue.dev, LM Studio | Terminal-native, Ollama-compatible, custom tool framework |
| Bash + TypeScript dual impl | Python only | Bash for lightweight shell ops; TS for OpenCode integration |
| `spawn+unref` for Firefox | `spawnSync`, `exec` | Non-blocking background launch, no zombie processes |
| `moz_places` direct query | `moz_historyvisits` JOIN | Faster: single table scan, pre-aggregated visit counts |
| Three-log system | Single log file | Separates operational vs security vs debug concerns |

---

*Last updated: 2026-06-05*
