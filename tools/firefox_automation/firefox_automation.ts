// OpenCode Custom Tool: Firefox Automation
// Automate Firefox: launch, read history, open multiple tabs

import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { spawn, spawnSync } from "child_process";
import { logger } from "../logger";

interface FirefoxSite {
  url: string;
  title?: string;
  visitCount?: number;
  lastVisit?: string;
}

interface LaunchResult {
  success: boolean;
  message: string;
  pid?: number;
  timestamp: string;
}

interface HistoryResult {
  success: boolean;
  sites: FirefoxSite[];
  count: number;
  timestamp: string;
}

interface OpenUrlsResult {
  success: boolean;
  message: string;
  urlsOpened: number;
  timestamp: string;
}

/**
 * Launch Firefox browser
 */
export async function launchFirefox(): Promise<LaunchResult> {
  const timestamp = new Date().toISOString();

  try {
    // Check if Firefox is installed
    const which = spawnSync("which", ["firefox"], { encoding: "utf-8" });
    if (which.status !== 0) {
      logger.progress("ERROR", "firefox_automation", "Firefox not found in PATH");
      return { success: false, message: "Firefox not installed or not in PATH", timestamp };
    }

    const proc = spawn("firefox", [], { detached: true, stdio: "ignore" });
    proc.unref();
    logger.progress("SUCCESS", "firefox_automation", `Firefox launched PID=${proc.pid}`);

    return {
      success: true,
      message: "Firefox launched",
      pid: proc.pid,
      timestamp,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || "Failed to launch Firefox",
      timestamp,
    };
  }
}

/**
 * Get Firefox browser history
 */
export async function getFirefoxHistory(): Promise<HistoryResult> {
  const timestamp = new Date().toISOString();
  const profileDir = path.join(os.homedir(), ".mozilla", "firefox");

  try {
    // Find default profile
    const profiles = fs.readdirSync(profileDir);
    const defaultProfile = profiles.find(
      (p) => p.includes("default") || p.includes("release")
    );

    if (!defaultProfile) {
      return {
        success: false,
        sites: [],
        count: 0,
        timestamp,
      };
    }

    const historyDb = path.join(profileDir, defaultProfile, "places.sqlite");

    if (!fs.existsSync(historyDb)) {
      return {
        success: false,
        sites: [],
        count: 0,
        timestamp,
      };
    }

    // FIX #3: pass full script via stdin, not as positional args
    // FIX #7: query moz_places directly ordered by visit_count (faster)
    const query = `
.mode json
SELECT url, title, visit_count,
       datetime(last_visit_date/1000000, 'unixepoch') as last_visit
FROM moz_places
WHERE url LIKE 'http%'
  AND visit_count > 0
ORDER BY visit_count DESC
LIMIT 20;
`;
    const result = spawnSync("sqlite3", [historyDb], {
      input: query,
      encoding: "utf-8",
      timeout: 5000,
    });

    if (result.status !== 0) {
      // Fallback: return empty if sqlite3 fails
      return {
        success: false,
        sites: [],
        count: 0,
        timestamp,
      };
    }

    const sites: FirefoxSite[] = JSON.parse(result.stdout || "[]");
    logger.info("INFO", "firefox_automation", `History retrieved: ${sites.length} sites`);

    return {
      success: true,
      sites,
      count: sites.length,
      timestamp,
    };
  } catch (error: any) {
    return {
      success: false,
      sites: [],
      count: 0,
      timestamp,
    };
  }
}

/**
 * Open multiple URLs in Firefox tabs
 * @param urls - Array of URLs to open
 */
export async function openUrlsInFirefox(urls: string[]): Promise<OpenUrlsResult> {
  const timestamp = new Date().toISOString();

  if (!urls || urls.length === 0) {
    return {
      success: false,
      message: "No URLs provided",
      urlsOpened: 0,
      timestamp,
    };
  }

  try {
    // Check if Firefox is running
    const psResult = spawnSync("pgrep", ["-x", "firefox"], {
      encoding: "utf-8",
    });
    const firefoxRunning = psResult.status === 0;

    logger.progress("INFO", "firefox_automation", `OPENING_URLS count=${urls.length}`);
    // FIX #6 + #8: use spawn+unref (non-blocking), no sleep between URLs
    for (const url of urls) {
      const proc = spawn("firefox", [url], { detached: true, stdio: "ignore" });
      proc.unref();
    }

    return {
      success: true,
      message: `Opened ${urls.length} URLs in Firefox`,
      urlsOpened: urls.length,
      timestamp,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || "Failed to open URLs",
      urlsOpened: 0,
      timestamp,
    };
  }
}

/**
 * Get frequent sites from config file
 */
export async function getFrequentSites(): Promise<HistoryResult> {
  const timestamp = new Date().toISOString();
  const toolDir = path.dirname(__filename);
  const configFile = path.join(toolDir, "daily_sites.json");

  try {
    if (!fs.existsSync(configFile)) {
      return {
        success: false,
        sites: [],
        count: 0,
        timestamp,
      };
    }

    const config = JSON.parse(fs.readFileSync(configFile, "utf-8"));
    const sites: FirefoxSite[] = config.frequentSites || [];

    return {
      success: true,
      sites,
      count: sites.length,
      timestamp,
    };
  } catch (error: any) {
    return {
      success: false,
      sites: [],
      count: 0,
      timestamp,
    };
  }
}

/**
 * Restore daily sites: get frequent sites and open in Firefox
 */
export async function restoreDailySites(): Promise<{
  success: boolean;
  message: string;
  sitesOpened: number;
  timestamp: string;
}> {
  const timestamp = new Date().toISOString();

  try {
    // Get frequent sites
    const sitesResult = await getFrequentSites();

    if (!sitesResult.success || sitesResult.count === 0) {
      return {
        success: false,
        message: "No daily sites configured",
        sitesOpened: 0,
        timestamp,
      };
    }

    // Extract URLs
    const urls = sitesResult.sites.map((s) => s.url);

    // Launch Firefox and wait for it to be ready before opening URLs
    const firefoxWasRunning = spawnSync("pgrep", ["-x", "firefox"], { encoding: "utf-8" }).status === 0;
    await launchFirefox();

    // FIX #4: only wait for startup if Firefox wasn't already running
    if (!firefoxWasRunning) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    // Open URLs
    const openResult = await openUrlsInFirefox(urls);

    logger.progress("SUCCESS", "firefox_automation", `Restored ${openResult.urlsOpened} daily sites`);
    return {
      success: openResult.success,
      message: `Restored ${openResult.urlsOpened} daily sites`,
      sitesOpened: openResult.urlsOpened,
      timestamp,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || "Failed to restore daily sites",
      sitesOpened: 0,
      timestamp,
    };
  }
}

/**
 * OpenCode tool definition
 */
export const toolDefinition = {
  name: "firefox_automation",
  description:
    "Automate Firefox: launch browser, read history, open multiple URLs in tabs, restore daily sites",
  category: "browser",
  parameters: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["launch", "history", "open_urls", "frequent_sites", "restore_daily"],
        description:
          "Action to perform: " +
          "'launch' = open Firefox, " +
          "'history' = get browser history, " +
          "'open_urls' = open URLs in tabs, " +
          "'frequent_sites' = get configured daily sites, " +
          "'restore_daily' = open daily sites in Firefox",
        default: "launch",
      },
      urls: {
        type: "array",
        items: { type: "string" },
        description: "URLs to open (for 'open_urls' action)",
      },
    },
    required: ["action"],
  },
  handler: async (params: any) => {
    const action = params.action || "launch";
    const urls = params.urls || [];

    switch (action) {
      case "launch":
        return await launchFirefox();
      case "history":
        return await getFirefoxHistory();
      case "open_urls":
        return await openUrlsInFirefox(urls);
      case "frequent_sites":
        return await getFrequentSites();
      case "restore_daily":
        return await restoreDailySites();
      default:
        return {
          success: false,
          message: `Unknown action: ${action}`,
        };
    }
  },
};

// CLI testing
if (require.main === module) {
  const action = process.argv[2] || "launch";

  (async () => {
    let result;
    switch (action) {
      case "launch":
        result = await launchFirefox();
        break;
      case "history":
        result = await getFirefoxHistory();
        break;
      case "frequent":
        result = await getFrequentSites();
        break;
      case "restore":
        result = await restoreDailySites();
        break;
      default:
        result = { success: false, message: "Unknown action" };
    }

    console.log(JSON.stringify(result, null, 2));
  })();
}
