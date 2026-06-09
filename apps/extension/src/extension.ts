import * as vscode from "vscode";
import { GitStatsViewProvider } from "./gitStatsViewProvider";

export function activate(context: vscode.ExtensionContext) {
  const provider = new GitStatsViewProvider(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(GitStatsViewProvider.viewType, provider),
    vscode.commands.registerCommand("gitStats.focus", async () => {
      await provider.focus();
    }),
    vscode.commands.registerCommand("gitStats.refresh", async () => {
      await provider.refresh();
    }),
    vscode.commands.registerCommand("gitStats.copySelected", async () => {
      await provider.requestCopySelected();
    }),
    vscode.commands.registerCommand("gitStats.copyAll", async () => {
      await provider.requestCopyAll();
    }),
    vscode.commands.registerCommand("gitStats.exportCsv", async () => {
      await provider.requestExportCsv();
    }),
    vscode.commands.registerCommand("gitStats.openSettings", () => {
      provider.openSettings();
    })
  );
}

export function deactivate() {}
