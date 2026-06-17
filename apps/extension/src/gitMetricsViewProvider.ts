import * as path from "path";
import * as vscode from "vscode";
import { formatDateRange, parseDateRange } from "@git-metrics/shared/date-ranges";
import { collectBranchInfo, collectGitMetrics, normalizeSelectedPathsText, rowsForReport } from "./gitMetricsService";
import {
  MODE_FAST_SUMMARY,
  defaultBranchScope,
  emptyBranchInfo,
  normalizeBranchScope,
  normalizeExcludeText,
  normalizePathFilterText,
  type BranchInfo,
  normalizeStatsMode,
  type GitMetricsState,
  type GitMetricsViewData,
  type TableSnapshot
} from "@git-metrics/shared/model";
import { snapshotToCsv, snapshotToTsv } from "@git-metrics/shared/table-text";

const stateKey = "gitMetrics.state";

type IncomingMessage =
  | { type: "ready"; payload?: Partial<GitMetricsState> }
  | { type: "refresh"; payload?: Partial<GitMetricsState> }
  | { type: "copy"; payload?: { snapshot?: TableSnapshot; selectedOnly?: boolean } }
  | { type: "exportCsv"; payload?: { snapshot?: TableSnapshot } }
  | { type: "selectPaths"; payload?: { currentPaths?: string } }
  | { type: "openSettings" };

export class GitMetricsViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "gitMetrics.view";

  private view?: vscode.WebviewView;
  private state: GitMetricsState;
  private branchInfo: BranchInfo = emptyBranchInfo;
  private refreshRun = 0;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.state = this.getInitialState();
    this.context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (
          event.affectsConfiguration("gitMetrics.mode") ||
          event.affectsConfiguration("gitMetrics.defaultMode") ||
          event.affectsConfiguration("gitMetrics.exclude") ||
          event.affectsConfiguration("gitMetrics.gitPath")
        ) {
          this.state = this.normalizeState(this.state);
          if (this.view) {
            void this.refresh();
          }
        }
      })
    );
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
    await vscode.commands.executeCommand("workbench.view.extension.gitMetrics");
  }

  public async refresh(payload?: Partial<GitMetricsState>) {
    if (!this.view) {
      await this.focus();
      if (!this.view) {
        return;
      }
    }

    this.state = this.normalizeState({ ...this.state, ...payload });
    await this.context.workspaceState.update(stateKey, this.state);
    const run = ++this.refreshRun;

    void this.refreshBranchInfo();

    await this.view.webview.postMessage({
      type: "loading",
      payload: this.state
    });

    try {
      const result = await collectGitMetrics(this.state);
      if (run !== this.refreshRun) {
        return;
      }

      if (result.kind === "success") {
        const payload: GitMetricsViewData = {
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
          title: "Git metrics failed unexpectedly",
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
    void vscode.commands.executeCommand("workbench.action.openSettings", "@ext:zhensherlock.git-metrics");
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
      case "selectPaths":
        await this.selectPaths(message.payload?.currentPaths);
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
    void vscode.window.showInformationMessage("Copied Git metrics rows.");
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
    void vscode.window.showInformationMessage(`Exported Git metrics to ${finalUri.fsPath}`);
  }

  private async selectPaths(currentPaths: string | undefined) {
    const folder = currentWorkspaceFolder();
    if (!folder) {
      return;
    }

    const selectedUris = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: true,
      canSelectMany: true,
      defaultUri: folder.uri,
      openLabel: "Select",
      title: "Select Paths to Filter by"
    });
    if (!selectedUris || selectedUris.length === 0) {
      return;
    }

    const selectedPaths = selectedUris
      .map((uri) => workspaceRelativePath(folder.uri.fsPath, uri.fsPath))
      .filter((value): value is string => Boolean(value));
    await this.view?.webview.postMessage({
      type: "pathsSelected",
      payload: {
        pathFilter: normalizeSelectedPathsText(currentPaths ?? "", selectedPaths)
      }
    });
  }

  private defaultCsvUri(): vscode.Uri | undefined {
    const folder = currentWorkspaceFolder();
    if (!folder) {
      return undefined;
    }
    return vscode.Uri.file(path.join(folder.uri.fsPath, "git-metrics.csv"));
  }

  private getInitialState(): GitMetricsState {
    const persistedState = this.context.workspaceState.get<Partial<GitMetricsState>>(stateKey);
    const config = vscode.workspace.getConfiguration("gitMetrics");
    const configuredMode = config.get("mode", config.get("defaultMode", MODE_FAST_SUMMARY));

    return this.normalizeState({
      mode: normalizeStatsMode(configuredMode),
      exclude: normalizeExcludeText(config.get("exclude", "")),
      dateRange: "",
      authorFilter: "",
      pathFilter: "",
      branchScope: defaultBranchScope,
      ...persistedState
    });
  }

  private normalizeState(value: Partial<GitMetricsState>): GitMetricsState {
    const config = vscode.workspace.getConfiguration("gitMetrics");
    const configuredMode = config.get("mode", config.get("defaultMode", MODE_FAST_SUMMARY));
    const dateRangeText = typeof value.dateRange === "string" ? value.dateRange.trim() : "";
    const parsedRange = dateRangeText ? parseDateRange(dateRangeText) : undefined;

    return {
      mode: normalizeStatsMode(configuredMode),
      exclude: normalizeExcludeText(config.get("exclude", "")),
      dateRange: parsedRange ? formatDateRange(parsedRange) : "",
      authorFilter: typeof value.authorFilter === "string" ? value.authorFilter.trim() : "",
      pathFilter: normalizePathFilterText(value.pathFilter),
      branchScope: normalizeBranchScope(value.branchScope)
    };
  }

  private async refreshBranchInfo() {
    const result = await collectBranchInfo();
    if (result.kind !== "success") {
      return;
    }

    this.branchInfo = result.branchInfo;
    await this.view?.webview.postMessage({
      type: "branchInfo",
      payload: this.branchInfo
    });
  }

  private getHtml(webview: vscode.Webview) {
    const nonce = getNonce();
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "media", "main.css"));
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "media", "main.js"));
    const initialState = JSON.stringify(this.state).replace(/</g, "\\u003c");
    const initialBranchInfo = JSON.stringify(this.branchInfo).replace(/</g, "\\u003c");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${styleUri}">
  <title>Git Metrics</title>
</head>
<body>
  <div id="app"></div>
  <script nonce="${nonce}">window.__INITIAL_STATE__ = ${initialState};</script>
  <script nonce="${nonce}">window.__INITIAL_BRANCH_INFO__ = ${initialBranchInfo};</script>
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

function workspaceRelativePath(workspacePath: string, selectedPath: string): string | undefined {
  const relativePath = path.relative(workspacePath, selectedPath).replace(/\\/g, "/");
  if (!relativePath) {
    return ".";
  }
  if (relativePath.startsWith("../") || relativePath === ".." || path.isAbsolute(relativePath)) {
    return undefined;
  }
  return relativePath;
}

function currentWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }

  const activeUri = vscode.window.activeTextEditor?.document.uri;
  const activeFolder = activeUri ? vscode.workspace.getWorkspaceFolder(activeUri) : undefined;
  return activeFolder ?? folders[0];
}
