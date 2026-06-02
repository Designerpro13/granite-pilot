// Central Logger for OpenCode Agent (TypeScript)
// Three logs: progress (prod), security (audit), general (info)

import * as fs from "fs";
import * as path from "path";
import * as os from "os";

const LOG_DIR = path.join(os.homedir(), ".opencode-agent", "logs");
const LOGS = {
  progress: path.join(LOG_DIR, "progress.log"),
  security: path.join(LOG_DIR, "security.log"),
  general:  path.join(LOG_DIR, "general.log"),
};

fs.mkdirSync(LOG_DIR, { recursive: true });

type Level    = "INFO" | "WARN" | "ERROR" | "SUCCESS";
type Category = "progress" | "security" | "general";

function write(category: Category, level: Level, source: string, message: string): void {
  const ts   = new Date().toISOString().replace("T", " ").slice(0, 19);
  const line = `[${ts}] [${level.padEnd(7)}] [${source}] ${message}\n`;
  fs.appendFileSync(LOGS[category], line);

  // Security events always surface to stderr
  if (category === "security") {
    process.stderr.write(`[SECURITY] [${level}] ${message}\n`);
  }
}

export const logger = {
  /** Task starts, completions, failures */
  progress: (level: Level, source: string, message: string) =>
    write("progress", level, source, message),

  /** Blocked commands, rejections, audit findings */
  security: (level: Level, source: string, message: string) =>
    write("security", level, source, message),

  /** Tool calls, results, debug info */
  info: (level: Level, source: string, message: string) =>
    write("general", level, source, message),
};
