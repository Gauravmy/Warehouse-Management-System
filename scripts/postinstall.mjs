// Installs the Chromium build Playwright needs for `npm test`.
// Skipped on static-hosting builds and when PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD is set.
// Never fails `npm install`: if the download fails, run `npm run test:install` manually.
import { spawnSync } from "node:child_process";

const skip =
  process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD ||
  process.env.VERCEL ||
  process.env.NETLIFY ||
  process.env.CF_PAGES ||
  process.env.RENDER;

if (skip) {
  console.log("[postinstall] Skipping Playwright browser download.");
} else {
  const result = spawnSync("npx", ["playwright", "install", "chromium"], { stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.warn("[postinstall] Could not install Chromium for Playwright. Run `npm run test:install` before `npm test`.");
  }
}
