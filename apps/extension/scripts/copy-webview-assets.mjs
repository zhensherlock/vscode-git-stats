import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const extensionRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const workspaceRoot = dirname(dirname(extensionRoot));
const webviewDist = join(workspaceRoot, "packages", "webview", "dist");
const mediaDir = join(extensionRoot, "media");

mkdirSync(mediaDir, { recursive: true });
copyFileSync(join(webviewDist, "main.js"), join(mediaDir, "main.js"));
copyFileSync(join(webviewDist, "main.css"), join(mediaDir, "main.css"));
