# SECOPS LOG — OpenCode Autonomous Desktop Agent

> Security audit trail, vulnerability findings, applied fixes, and ongoing security posture.  
> **Auditor:** Kiro (AI) + Developer Review  
> **Scope:** `tools/shell_executor/`, `tools/firefox_automation/`

---

## Security Posture Summary

| Category | Status |
|----------|--------|
| Command injection prevention | ✅ Fixed |
| Subprocess execution safety | ✅ Fixed |
| Broken/malicious imports | ✅ Fixed |
| Database query injection | ✅ Fixed |
| Race condition (browser startup) | ✅ Fixed |
| Audit logging | ✅ Implemented |
| Blocked command enforcement | ✅ Implemented |
| Whitelist mode available | ✅ Implemented |

---

## Audit Sessions

---

### 2026-06-05 — Audit #1 (Initial Implementation Review)

**Scope:** Full code review of `executor.sh`, `shell_executor.ts`, `firefox_automation.sh`, `firefox_automation.ts`  
**Trigger:** Post-implementation audit before proceeding to further tasks

---

### Findings

---

#### [SEC-001] 🔴 CRITICAL — Command Injection via `eval`

**File:** `tools/shell_executor/executor.sh`  
**Severity:** Critical  
**Status:** ✅ Fixed

**Description:**  
All three execution modes (`logged`, `approved`, `interactive`) used `eval "$COMMAND"` to execute shell commands. The blocked list check runs only against the base command (first token). Any shell metacharacter — `;`, `&&`, `|`, `$()`, `` ` `` — allows chaining arbitrary commands that bypass the block list entirely.

**Proof of concept:**
```bash
# Attacker input from LLM prompt injection:
./executor.sh "ls; rm -rf ~" "logged"
# Base command = "ls" → passes blocked list check
# eval runs BOTH: ls AND rm -rf ~
```

**Root cause:** `eval` evaluates its argument as a full shell expression, including any metacharacters the input string contains.

**Fix applied:**
1. Replaced `eval "$COMMAND"` with `bash -c "$COMMAND"` in a dedicated `safe_exec()` function
2. Added `contains_metacharacters()` check that runs **before** blocked list check, rejecting any command containing `;|&$\`(){}\\<>`
3. If metacharacters detected → command rejected, logged to `security.log`, exit 1

**Code diff (executor.sh):**
```bash
# BEFORE (vulnerable)
if output=$(eval "$COMMAND" 2>&1); then

# AFTER (fixed)
contains_metacharacters() {
    [[ "$1" =~ [';|&$`(){}\\<>'] ]]
}
safe_exec() {
    local cmd="$1"
    if output=$(bash -c "$cmd" 2>&1); then
```

---

#### [SEC-002] 🔴 CRITICAL — Broken Runtime Import (`sqlite3` npm package)

**File:** `tools/firefox_automation/firefox_automation.ts`  
**Severity:** Critical  
**Status:** ✅ Fixed

**Description:**  
`import * as sqlite3 from "sqlite3"` was present at the top of the file. The `sqlite3` npm package was never installed, never used (all database access goes through CLI `spawnSync("sqlite3", ...)`), and would crash the entire module on import with `Cannot find module 'sqlite3'`. This would silently break all Firefox automation functions.

**Fix applied:**  
Removed the unused import entirely.

```typescript
// BEFORE
import * as sqlite3 from "sqlite3";  // ← removed

// AFTER
import { spawn, spawnSync } from "child_process";  // only what's used
```

---

#### [SEC-003] 🟡 MEDIUM — sqlite3 CLI Argument Injection / Wrong API Usage

**File:** `tools/firefox_automation/firefox_automation.ts` and `firefox_automation.sh`  
**Severity:** Medium  
**Status:** ✅ Fixed

**Description:**  
The `sqlite3` CLI was called with `.mode json` as a positional argument:
```typescript
spawnSync("sqlite3", [historyDb, ".mode json", query])
```
The sqlite3 CLI does not accept dot-commands (`.mode`, `.headers`, etc.) as positional arguments — those are interactive session directives. The `.mode json` argument was silently ignored, causing the query to return plain-text output instead of JSON. The subsequent `JSON.parse()` call would throw a `SyntaxError`, crashing the history function. Additionally, passing a multi-line SQL query as a positional argument risks edge cases with shell quoting.

**Fix applied:**  
Changed to pass the full script (dot-commands + SQL) via `stdin` using `input:` option in `spawnSync`:

```typescript
// BEFORE (broken)
spawnSync("sqlite3", [historyDb, ".mode json", query], { encoding: "utf-8" })

// AFTER (correct)
spawnSync("sqlite3", [historyDb], { input: ".mode json\nSELECT ...", encoding: "utf-8" })
```

Same fix applied in `firefox_automation.sh` using a proper heredoc with quoted delimiter `'EOF'` to prevent variable expansion in the SQL query.

---

#### [SEC-004] 🟡 MEDIUM — Race Condition: Browser Startup

**File:** `tools/firefox_automation/firefox_automation.ts` — `restoreDailySites()`  
**Severity:** Medium  
**Status:** ✅ Fixed

**Description:**  
`restoreDailySites()` called `launchFirefox()` immediately followed by `openUrlsInFirefox()` with no startup delay. `launchFirefox()` uses `spawn+unref` (non-blocking), meaning Firefox process is spawned but not yet ready to accept `--new-tab` commands. The subsequent URL open calls would either be ignored, open new windows instead of tabs, or fail silently — producing a broken user experience for the primary use case ("open my daily sites").

**Fix applied:**  
Added pre-launch check for Firefox running state. Startup delay (2000ms) applied only when Firefox was not already running:

```typescript
const firefoxWasRunning = spawnSync("pgrep", ["-x", "firefox"]).status === 0;
await launchFirefox();
if (!firefoxWasRunning) {
  await new Promise((resolve) => setTimeout(resolve, 2000));
}
await openUrlsInFirefox(urls);
```

---

#### [SEC-005] 🟡 MEDIUM — `spawnSync` with `detached: true` is Blocking

**File:** `tools/firefox_automation/firefox_automation.ts`  
**Severity:** Medium  
**Status:** ✅ Fixed

**Description:**  
`spawnSync("firefox", [], { detached: true, stdio: "ignore" })` was used to launch Firefox and open URLs. Despite `detached: true`, `spawnSync` **always blocks** until the child process exits. For a long-running process like Firefox, this would freeze the agent indefinitely (or until the 30s timeout killed it). This also blocked the agent's tool-calling loop, preventing any subsequent tool calls from executing.

**Fix applied:**  
Replaced all `spawnSync` Firefox launches with `spawn` (async) + `proc.unref()`:

```typescript
// BEFORE (blocking)
spawnSync("firefox", [url], { detached: true, stdio: "ignore" })

// AFTER (non-blocking)
const proc = spawn("firefox", [url], { detached: true, stdio: "ignore" });
proc.unref();  // detach from Node.js event loop
```

---

#### [SEC-006] 🟢 MINOR — Inefficient History Query (Performance/DoS risk)

**File:** `tools/firefox_automation/firefox_automation.ts` and `firefox_automation.sh`  
**Severity:** Minor  
**Status:** ✅ Fixed

**Description:**  
The original query joined `moz_historyvisits` (potentially millions of rows for active users) with `moz_places` on every call:
```sql
SELECT m.url, m.title, h.visit_count ...
FROM moz_historyvisits h
JOIN moz_places m ON m.id = h.place_id
WHERE m.url LIKE 'http%'
ORDER BY h.visit_date DESC LIMIT 20
```
For users with heavy browsing history, this join could take several seconds, hanging the agent tool call and consuming significant CPU — unacceptable on a 4-core CPU already running Granite inference.

**Fix applied:**  
Replaced join query with direct `moz_places` table scan (visit_count is pre-aggregated):
```sql
SELECT url, title, visit_count,
       datetime(last_visit_date/1000000, 'unixepoch') as last_visit
FROM moz_places
WHERE url LIKE 'http%' AND visit_count > 0
ORDER BY visit_count DESC LIMIT 20
```

---

#### [SEC-007] 🟢 MINOR — Per-URL Sleep Blocking Agent Loop

**File:** `tools/firefox_automation/firefox_automation.ts` and `firefox_automation.sh`  
**Severity:** Minor  
**Status:** ✅ Fixed

**Description:**  
500ms `setTimeout` between each URL open (5 sites = 2.5s artificial wait). Combined with the blocking `spawnSync` issue (SEC-005), this stalled the agent's tool-calling loop for extended periods, degrading responsiveness.

**Fix applied:**  
Removed sleep entirely. All URLs are opened via rapid non-blocking `spawn+unref` calls. Firefox handles concurrent open requests correctly.

---

## Open / Future Security Considerations

| ID | Risk | Mitigation Needed | Priority |
|----|------|-------------------|----------|
| SEC-F01 | LLM prompt injection could craft commands designed to pass metacharacter filter | Stricter input sanitization, command intent validation layer | Medium |
| SEC-F02 | `daily_sites.json` is user-editable; no URL validation | Add URL format validation before passing to Firefox | Low |
| SEC-F03 | `places.sqlite` accessed while Firefox is open — may cause DB lock errors | Add retry logic or WAL mode check | Low |
| SEC-F04 | No rate limiting on shell executor (agent could spam commands) | Add call frequency limiter in OpenCode tool config | Medium |
| SEC-F05 | Firefox extension (Phase 2) will expose DOM/form access — high attack surface | Implement per-origin permission model, user approval for sensitive actions | High (when built) |

---

## Security Architecture Principles

1. **Metacharacter rejection first** — before blocked list, before execution
2. **Whitelist over blacklist** — `approved` mode only runs known-safe commands
3. **Audit everything** — all security events go to `security.log` AND stderr
4. **No eval** — use `bash -c` with controlled input, never `eval`
5. **Non-blocking process spawning** — `spawn+unref` prevents agent lockup
6. **User retains override** — `interactive` mode always available as fallback
7. **Local only** — no outbound network calls from any tool

---

*Last updated: 2026-06-05*  
*Next audit: After Task 7 (App Launcher) implementation*
