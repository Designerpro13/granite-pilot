// OpenCode Custom Tool: Shell Executor
// Allows agents to run shell commands with safety controls

import * as fs from "fs";
import * as path from "path";
import { execSync, spawnSync } from "child_process";
import { logger } from "../logger";

interface ExecutionResult {
  success: boolean;
  output: string;
  error?: string;
  exitCode: number;
  timestamp: string;
  command: string;
}

/**
 * Execute a shell command with safety controls
 * @param command - Shell command to execute
 * @param approvalMode - "logged" (default), "approved" (whitelist only), or "interactive" (ask user)
 */
export async function executeShellCommand(
  command: string,
  approvalMode: string = "logged"
): Promise<ExecutionResult> {
  const timestamp = new Date().toISOString();
  const toolDir = path.dirname(__filename);
  const executorScript = path.join(toolDir, "executor.sh");

  // Validate inputs
  if (!command || command.trim().length === 0) {
    return {
      success: false,
      output: "",
      error: "No command provided",
      exitCode: 1,
      timestamp,
      command,
    };
  }

  if (!["logged", "approved", "interactive"].includes(approvalMode)) {
    return {
      success: false,
      output: "",
      error: `Invalid approval mode: ${approvalMode}. Use: logged, approved, or interactive`,
      exitCode: 1,
      timestamp,
      command,
    };
  }

  try {
    logger.progress("INFO", "shell_executor", `EXECUTING mode=${approvalMode}: ${command}`);
    logger.info("INFO", "shell_executor", `spawnSync executor.sh command="${command}"`);

    const result = spawnSync("bash", [executorScript, command, approvalMode], {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 30000, // 30 second timeout
    });

    const success = result.status === 0 || result.status === null;
    const output = result.stdout?.trim() || "";
    const error = result.stderr?.trim() || "";

    if (success) {
      logger.progress("SUCCESS", "shell_executor", `EXIT=0 cmd="${command}"`);
    } else {
      logger.progress("ERROR", "shell_executor", `EXIT=${result.status} cmd="${command}"`);
      if (error.includes("blocked") || error.includes("REJECTED") || error.includes("metachar")) {
        logger.security("WARN", "shell_executor", `BLOCKED cmd="${command}" reason="${error}"`);
      }
    }

    return {
      success,
      output: output || error,
      error: !success ? (error || result.stdout) : undefined,
      exitCode: result.status || 0,
      timestamp,
      command,
    };
  } catch (error: any) {
    return {
      success: false,
      output: "",
      error: error.message || "Unknown execution error",
      exitCode: 1,
      timestamp,
      command,
    };
  }
}

/**
 * OpenCode tool definition for registration
 */
export const toolDefinition = {
  name: "shell_executor",
  description:
    "Execute shell commands with safety controls and logging. " +
    "Safe commands execute immediately. Risky commands require approval or user confirmation.",
  category: "system",
  parameters: {
    type: "object",
    properties: {
      command: {
        type: "string",
        description:
          "Shell command to execute. Examples: 'ls -la', 'ps aux', 'which firefox', 'df -h'",
      },
      approvalMode: {
        type: "string",
        enum: ["logged", "approved", "interactive"],
        description:
          "Execution mode: 'logged' = run + log (default), " +
          "'approved' = only run if whitelisted, " +
          "'interactive' = ask user before executing",
        default: "logged",
      },
    },
    required: ["command"],
  },
  handler: executeShellCommand,
};

// CLI usage for testing
if (require.main === module) {
  const command = process.argv[2] || "ls";
  const mode = process.argv[3] || "logged";

  executeShellCommand(command, mode).then((result) => {
    console.log(JSON.stringify(result, null, 2));
  });
}
