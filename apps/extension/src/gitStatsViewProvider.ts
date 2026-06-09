import * as path from "path";
import * as vscode from "vscode";
import { formatDateRange, parseDateRange, thisWeekDateTimeRange } from "@git-stats/shared/date-ranges";
import { collectGitStats, rowsForReport } from "./gitStatsService";
import {
  MODE_FAST_SUMMARY,
  normalizeExcludeText,
  normalizeStatsMode,
  type GitStatsState,
  type GitStatsViewData,
  type TableSnapshot
} from "@git-stats/shared/model";
import { snapshotToCsv, snapshotToTsv } from "@git-stats/shared/table-text";

const stateKey = "gitStats.state";

type IncomingMessage =
  | { type: "ready"; payload?: Partial<GitStatsState> }
  | { type: "refresh"; payload?: Partial<GitStatsState> }
  | { type: "copy"; payload?: { snapshot?: TableSnapshot; selectedOnly?: boolean } }
  | { type: "exportCsv"; payload?: { snapshot?: TableSnapshot } }
  | { type: "openSettings" };

export class GitStatsViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "gitStats.view";

  private view?: vscode.WebviewView;
  private state: GitStatsState;
  private refreshRun = 0;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.state = this.getInitialState();
  }

  public resolveWebviewView(webviewView: vscode.WebviewView) {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, "media")]
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);
    webviewView.webview.onDidReceiveMessage((message: IncomingMessage) => {
      void this.handleMessage(message);
    });
  }

  public async focus() {
    await vscode.commands.executeCommand("workbench.view.extension.gitStats");
  }

  public async refresh(payload?: Partial<GitStatsState>) {
    if (!this.view) {
      await this.focus();
      if (!this.view) {
        return;
      }
    }

    this.state = this.normalizeState({ ...this.state, ...payload });
    await this.context.workspaceState.update(stateKey, this.state);
    const run = ++this.refreshRun;

    await this.view.webview.postMessage({
      type: "loading",
      payload: this.state
    });

    try {
      const result = await collectGitStats(this.state);
      if (run !== this.refreshRun) {
        return;
      }

      if (result.kind === "success") {
        const payload: GitStatsViewData = {
          mode: result.report.mode,
          workspaceName: result.workspaceName,
          workspacePath: result.workspacePath,
          repoPath: result.repoPath,
          rows: rowsForReport(result.report),
          generatedAt: result.generatedAt
        };
        await this.view.webview.postMessage({
          type: "result",
          payload: {
            state: this.state,
            result: payload
          }
        });
        return;
      }

      await this.view.webview.postMessage({
        type: "state",
        payload: {
          state: this.state,
          title: result.title,
          message: result.message,
          details: result.kind === "failure" ? result.details : undefined,
          severity: result.kind === "failure" ? "error" : "info"
        }
      });

      if (result.kind === "failure" && result.notify) {
        void vscode.window.showErrorMessage(`${result.title}: ${result.message}`);
      }
    } catch (error) {
      if (run !== this.refreshRun) {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      await this.view.webview.postMessage({
        type: "state",
        payload: {
          state: this.state,
          title: "Git stats failed unexpectedly",
          message: `Unexpected error: ${message}`,
          severity: "error"
        }
      });
    }
  }

  public async requestExportCsv() {
    await this.requestClientSnapshot("exportCsv");
  }

  public async requestCopyAll() {
    await this.requestClientSnapshot("copyAll");
  }

  public async requestCopySelected() {
    await this.requestClientSnapshot("copySelected");
  }

  public openSettings() {
    void vscode.commands.executeCommand("workbench.action.openSettings", "@ext:zhensherlock.git-stats");
  }

  private async handleMessage(message: IncomingMessage) {
    switch (message.type) {
      case "ready":
        await this.refresh(message.payload);
        break;
      case "refresh":
        await this.refresh(message.payload);
        break;
      case "copy":
        await this.copySnapshot(message.payload?.snapshot, message.payload?.selectedOnly ?? false);
        break;
      case "exportCsv":
        await this.exportSnapshot(message.payload?.snapshot);
        break;
      case "openSettings":
        this.openSettings();
        break;
    }
  }

  private async requestClientSnapshot(type: "exportCsv" | "copyAll" | "copySelected") {
    if (!this.view) {
      await this.focus();
      return;
    }

    await this.view.webview.postMessage({
      type: "requestSnapshot",
      payload: { action: type }
    });
  }

  private async copySnapshot(snapshot: TableSnapshot | undefined, selectedOnly: boolean) {
    if (!snapshot || snapshot.rows.length === 0) {
      void vscode.window.showInformationMessage(selectedOnly ? "No selected rows to copy." : "No rows to copy.");
      return;
    }

    await vscode.env.clipboard.writeText(snapshotToTsv(snapshot));
    void vscode.window.showInformationMessage("Copied Git stats rows.");
  }

  private async exportSnapshot(snapshot: TableSnapshot | undefined) {
    if (!snapshot || snapshot.rows.length === 0) {
      void vscode.window.showInformationMessage("No rows to export.");
      return;
    }

    const targetUri = await vscode.window.showSaveDialog({
      defaultUri: this.defaultCsvUri(),
      filters: {
        CSV: ["csv"]
      },
      saveLabel: "Export"
    });
    if (!targetUri) {
      return;
    }

    const finalUri = ensureCsvExtension(targetUri);
    await vscode.workspace.fs.writeFile(finalUri, new TextEncoder().encode(snapshotToCsv(snapshot)));
    void vscode.window.showInformationMessage(`Exported Git stats to ${finalUri.fsPath}`);
  }

  private defaultCsvUri(): vscode.Uri | undefined {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      return undefined;
    }
    return vscode.Uri.file(path.join(folder.uri.fsPath, "git-stats.csv"));
  }

  private getInitialState(): GitStatsState {
    const persistedState = this.context.workspaceState.get<Partial<GitStatsState>>(stateKey);
    const config = vscode.workspace.getConfiguration("gitStats");
    const configuredMode = config.get("mode", config.get("defaultMode", MODE_FAST_SUMMARY));

    return this.normalizeState({
      mode: normalizeStatsMode(configuredMode),
      exclude: normalizeExcludeText(config.get("exclude", "")),
      dateRange: formatDateRange(thisWeekDateTimeRange()),
      authorFilter: "",
      ...persistedState
    });
  }

  private normalizeState(value: Partial<GitStatsState>): GitStatsState {
    const fallbackRange = formatDateRange(thisWeekDateTimeRange());
    const parsedRange = typeof value.dateRange === "string" ? parseDateRange(value.dateRange) : undefined;

    return {
      mode: normalizeStatsMode(value.mode),
      exclude: normalizeExcludeText(value.exclude),
      dateRange: parsedRange ? formatDateRange(parsedRange) : fallbackRange,
      authorFilter: typeof value.authorFilter === "string" ? value.authorFilter.trim() : ""
    };
  }

  private getHtml(webview: vscode.Webview) {
    const nonce = getNonce();
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "media", "main.css"));
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "media", "main.js"));
    const initialState = JSON.stringify(this.state).replace(/</g, "\\u003c");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${styleUri}">
  <title>Git Stats</title>
</head>
<body>
  <div id="app"></div>
  <script nonce="${nonce}">window.__INITIAL_STATE__ = ${initialState};</script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function ensureCsvExtension(uri: vscode.Uri): vscode.Uri {
  if (uri.fsPath.toLowerCase().endsWith(".csv")) {
    return uri;
  }
  return vscode.Uri.file(`${uri.fsPath}.csv`);
}

function getNonce() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let nonce = "";
  for (let index = 0; index < 32; index += 1) {
    nonce += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return nonce;
}
