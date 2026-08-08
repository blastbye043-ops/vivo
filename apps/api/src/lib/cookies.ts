// Cookie support for yt-dlp, needed to work around YouTube's
// "Sign in to confirm you're not a bot" bot-check on datacenter IPs
// (Render, Railway, Fly, etc. are all commonly flagged).
//
// Configure via ONE of:
//   YTDLP_COOKIES_FILE  — absolute path to a Netscape-format cookies.txt
//                          already present on disk (e.g. mounted as a
//                          Render "Secret File").
//   YTDLP_COOKIES_B64   — the same cookies.txt, base64-encoded, passed as a
//                          regular env var. Decoded to disk once at startup.
//
// How to get cookies.txt:
//   1. Log into youtube.com in a normal browser, in a private/incognito
//      window (so the session isn't tied to your everyday cookies rotating).
//   2. Install a "Get cookies.txt LOCALLY" extension (Chrome/Firefox) and
//      export cookies for youtube.com in Netscape format.
//   3. Either set YTDLP_COOKIES_FILE (if your host supports mounting a
//      secret file) or `base64 -i cookies.txt` and set YTDLP_COOKIES_B64.
//
// If neither is set, yt-dlp runs without cookies — fine for local dev,
// but on a datacenter host you will likely hit the bot-check error.

import fs from "fs";
import os from "os";
import path from "path";
import { logger } from "./logger";

let resolvedCookiesPath: string | null = null;
let attempted = false;

function resolve(): string | null {
  if (attempted) return resolvedCookiesPath;
  attempted = true;

  const filePath = process.env.YTDLP_COOKIES_FILE;
  if (filePath) {
    if (fs.existsSync(filePath)) {
      resolvedCookiesPath = filePath;
      logger.info({ path: filePath }, "Using yt-dlp cookies from YTDLP_COOKIES_FILE");
      return resolvedCookiesPath;
    }
    logger.warn({ path: filePath }, "YTDLP_COOKIES_FILE was set but the file does not exist");
  }

  const b64 = process.env.YTDLP_COOKIES_B64;
  if (b64) {
    try {
      const decoded = Buffer.from(b64, "base64").toString("utf8");
      const outPath = path.join(os.tmpdir(), "ytdown-cookies.txt");
      fs.writeFileSync(outPath, decoded, { mode: 0o600 });
      resolvedCookiesPath = outPath;
      logger.info("Decoded yt-dlp cookies from YTDLP_COOKIES_B64");
      return resolvedCookiesPath;
    } catch (err) {
      logger.error({ err }, "Failed to decode YTDLP_COOKIES_B64");
    }
  }

  return null;
}

/** Returns ["--cookies", "<path>"] if cookies are configured, else []. */
export function getCookieArgs(): string[] {
  const cookiesPath = resolve();
  return cookiesPath ? ["--cookies", cookiesPath] : [];
}
