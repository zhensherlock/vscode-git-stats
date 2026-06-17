import * as vscode from "vscode";
import { GitMetricsViewProvider } from "./gitMetricsViewProvider";

export function activate(context: vscode.ExtensionContext) {
  const provider = new GitMetricsViewProvider(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(GitMetricsViewProvider.viewType, provider),
    vscode.commands.registerCommand("gitMetrics.focus", async () => {
      await provider.focus();
    }),
    vscode.commands.registerCommand("gitMetrics.refresh", async () => {
      await provider.refresh();
    }),
    vscode.commands.registerCommand("gitMetrics.copySelected", async () => {
      await provider.requestCopySelected();
    }),
    vscode.commands.registerCommand("gitMetrics.copyAll", async () => {
      await provider.requestCopyAll();
    }),
    vscode.commands.registerCommand("gitMetrics.exportCsv", async () => {
      await provider.requestExportCsv();
    }),
    vscode.commands.registerCommand("gitMetrics.openSettings", () => {
      provider.openSettings();
    })
  );
}

export function deactivate() {}
