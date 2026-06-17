import { spawn } from "child_process";
import * as fs from "fs";
import * as vscode from "vscode";
import {
  BRANCH_SCOPE_ALL_LOCAL,
  BRANCH_SCOPE_CUSTOM,
  BRANCH_SCOPE_HEAD,
  BRANCH_SCOPE_SELECTED,
  emptyBranchInfo,
  MODE_DETAILED,
  normalizeBranchScope,
  normalizePathFilterText,
  parsePathFilterPaths,
  parseExcludePaths,
  type BranchInfo,
  type BranchScope,
  type GitMetricsState,
  type StatsMode,
  type StatsTableRow
} from "@git-metrics/shared/model";
import { formatGitDateTime, parseDateRange } from "@git-metrics/shared/date-ranges";

const detailedSeparator = "\x1f";
const gitRepositoryTimeoutMs = 10_000;
const gitLogTimeoutMs = 60_000;
const maxGitOutputBytes = 50 * 1024 * 1024;

export interface GitMetricsReport {
  mode: StatsMode;
  userStats: UserStats[];
}

export type GitMetricsResult =
  | {
      kind: "success";
      report: GitMetricsReport;
      workspaceName: string;
      workspacePath: string;
      repoPath: string;
      generatedAt: string;
    }
  | {
      kind: "empty";
      title: string;
      message: string;
    }
  | {
      kind: "failure";
      title: string;
      message: string;
      details?: string;
      notify?: boolean;
    };

export type BranchInfoResult =
  | {
      kind: "success";
      branchInfo: BranchInfo;
    }
  | GitMetricsFailure;

interface UserStats {
  author: string;
  addedLines: number;
  deletedLines: number;
  modifiedFileCount: number;
  commitCount: number;
  commits: CommitStats[];
}

interface CommitStats {
  hash: string;
  date: string;
  addedLines: number;
  deletedLines: number;
  modifiedFileCount: number;
  files: CommitFilesStats[];
}

interface CommitFilesStats {
  addedLines: number;
  deletedLines: number;
  fileName: string;
}

type GitFailureReason = "NOT_GIT_REPOSITORY" | "GIT_UNAVAILABLE" | "COMMAND_FAILED" | "TIMEOUT";

interface CommandResult {
  exitCode: number | null;
  output: string;
  timedOut: boolean;
  exceptionMessage?: string;
}

type GitMetricsFailure = Extract<GitMetricsResult, { kind: "failure" }>;
type StatsCollectionResult = { kind: "data"; userStats: UserStats[] } | GitMetricsFailure;

export async function collectGitMetrics(state: GitMetricsState): Promise<GitMetricsResult> {
  const workspaceFolder = getCurrentWorkspaceFolder();
  if (!workspaceFolder || !fs.existsSync(workspaceFolder.uri.fsPath)) {
    return failure("Unable to read project directory", "The project path is missing or unavailable.");
  }

  const dateRangeText = state.dateRange.trim();
  const dateRange = dateRangeText ? parseDateRange(dateRangeText) : undefined;
  if (dateRangeText && !dateRange) {
    return failure("Invalid date range", "Use yyyy-MM-dd - yyyy-MM-dd.");
  }

  const cwd = workspaceFolder.uri.fsPath;
  const gitPath = getConfiguredGitPath();

  const repositoryCheck = await checkRepository(cwd, gitPath);
  if (repositoryCheck) {
    return repositoryCheck;
  }

  const startDate = dateRange ? formatGitDateTime(dateRange.start) : undefined;
  const endDate = dateRange ? formatGitDateTime(dateRange.end) : undefined;
  const excludePaths = parseExcludePaths(state.exclude);
  const includePaths = parsePathFilterPaths(state.pathFilter);
  const branchScope = normalizeBranchScope(state.branchScope);
  const statsResult =
    state.mode === MODE_DETAILED
      ? await getDetailedUserStats(cwd, gitPath, startDate, endDate, excludePaths, branchScope, includePaths)
      : await getFastSummaryUserStats(cwd, gitPath, startDate, endDate, excludePaths, branchScope, includePaths);

  if (statsResult.kind === "failure") {
    return statsResult;
  }

  if (statsResult.userStats.length === 0) {
    return {
      kind: "empty",
      title: "No Git changes in this date range",
      message: "Try a wider date range or adjust excluded paths."
    };
  }

  return {
    kind: "success",
    report: {
      mode: state.mode,
      userStats: statsResult.userStats
    },
    workspaceName: workspaceFolder.name,
    workspacePath: cwd,
    repoPath: await getRepoPath(cwd, gitPath),
    generatedAt: new Date().toISOString()
  };
}

export async function collectBranchInfo(): Promise<BranchInfoResult> {
  const workspaceFolder = getCurrentWorkspaceFolder();
  if (!workspaceFolder || !fs.existsSync(workspaceFolder.uri.fsPath)) {
    return failure("Unable to read project directory", "The project path is missing or unavailable.");
  }

  const cwd = workspaceFolder.uri.fsPath;
  const gitPath = getConfiguredGitPath();
  const repositoryCheck = await checkRepository(cwd, gitPath);
  if (repositoryCheck) {
    return repositoryCheck;
  }

  const currentBranchResult = await runGit(cwd, gitPath, ["branch", "--show-current"], gitRepositoryTimeoutMs);
  const currentBranchFailure = commandFailure(currentBranchResult);
  if (currentBranchFailure) {
    return currentBranchFailure;
  }

  const localBranchesResult = await runGit(
    cwd,
    gitPath,
    ["for-each-ref", "--format=%(refname:short)", "refs/heads"],
    gitRepositoryTimeoutMs
  );
  const localBranchesFailure = commandFailure(localBranchesResult);
  if (localBranchesFailure) {
    return localBranchesFailure;
  }

  const remoteBranchesResult = await runGit(
    cwd,
    gitPath,
    ["for-each-ref", "--format=%(refname:short)", "refs/remotes"],
    gitRepositoryTimeoutMs
  );
  const remoteBranchesFailure = commandFailure(remoteBranchesResult);
  if (remoteBranchesFailure) {
    return remoteBranchesFailure;
  }

  return {
    kind: "success",
    branchInfo: {
      ...emptyBranchInfo,
      currentBranch: currentBranchResult.output.trim() || undefined,
      localBranches: parseBranchLines(localBranchesResult.output),
      remoteBranches: parseBranchLines(remoteBranchesResult.output).filter((branch) => !branch.endsWith("/HEAD"))
    }
  };
}

export function rowsForReport(report: GitMetricsReport): StatsTableRow[] {
  return report.userStats.map((item) => ({
    author: item.author,
    commitCount: report.mode === MODE_DETAILED ? item.commitCount : undefined,
    addedLines: item.addedLines,
    deletedLines: item.deletedLines,
    modifiedFileCount: item.modifiedFileCount
  }));
}

async function checkRepository(cwd: string, gitPath: string): Promise<GitMetricsFailure | undefined> {
  const commandResult = await runGit(cwd, gitPath, ["rev-parse", "--is-inside-work-tree"], gitRepositoryTimeoutMs);
  const commandFailureResult = commandFailure(commandResult);
  if (commandFailureResult) {
    return commandFailureResult;
  }

  if (commandResult.output.trim() === "true") {
    return undefined;
  }

  return failure(
    "Current project is not a Git repository",
    "Open a project that contains a .git directory, or select the correct repository root.",
    commandDetails(commandResult)
  );
}

async function getFastSummaryUserStats(
  cwd: string,
  gitPath: string,
  startDate: string | undefined,
  endDate: string | undefined,
  excludePaths: string[],
  branchScope: BranchScope,
  includePaths: string[]
): Promise<StatsCollectionResult> {
  const commandResult = await runGit(
    cwd,
    gitPath,
    [
      "log",
      "--format=%aN",
      ...buildDateArgs(startDate, endDate),
      "--numstat",
      ...buildRevisionArgs(branchScope),
      "--",
      ...buildPathspecArgs(includePaths, excludePaths)
    ],
    gitLogTimeoutMs
  );

  if (isEmptyRepositoryLog(commandResult)) {
    return { kind: "data", userStats: [] };
  }

  const commandFailureResult = commandFailure(commandResult);
  if (commandFailureResult) {
    return commandFailureResult;
  }

  return { kind: "data", userStats: parseFastSummary(commandResult.output) };
}

async function getDetailedUserStats(
  cwd: string,
  gitPath: string,
  startDate: string | undefined,
  endDate: string | undefined,
  excludePaths: string[],
  branchScope: BranchScope,
  includePaths: string[]
): Promise<StatsCollectionResult> {
  const commandResult = await runGit(
    cwd,
    gitPath,
    [
      "log",
      "--numstat",
      `--pretty=format:%x1f%h%x1f%ad%x1f%aN`,
      ...buildDateArgs(startDate, endDate),
      ...buildRevisionArgs(branchScope),
      "--",
      ...buildPathspecArgs(includePaths, excludePaths)
    ],
    gitLogTimeoutMs
  );

  if (isEmptyRepositoryLog(commandResult)) {
    return { kind: "data", userStats: [] };
  }

  const commandFailureResult = commandFailure(commandResult);
  if (commandFailureResult) {
    return commandFailureResult;
  }

  return { kind: "data", userStats: parseDetailed(commandResult.output) };
}

function buildDateArgs(startDate: string | undefined, endDate: string | undefined): string[] {
  return [startDate ? `--since=${startDate}` : undefined, endDate ? `--until=${endDate}` : undefined].filter(
    (value): value is string => Boolean(value)
  );
}

function buildRevisionArgs(branchScope: BranchScope): string[] {
  switch (branchScope.type) {
    case BRANCH_SCOPE_HEAD:
      return ["HEAD"];
    case BRANCH_SCOPE_ALL_LOCAL:
      return ["--branches"];
    case BRANCH_SCOPE_SELECTED:
      return branchScope.branches.map((branch) => branch.refName);
    case BRANCH_SCOPE_CUSTOM:
      return [branchScope.revisionRange];
    default:
      return [];
  }
}

function buildPathspecArgs(includePaths: string[], excludePaths: string[]): string[] {
  const includedPathspecs = includePaths.length > 0 ? includePaths : ["."];
  return [...includedPathspecs, ...excludePaths.map((path) => `:(exclude)${path}`)];
}

function parseFastSummary(output: string): UserStats[] {
  const userStatsData = new Map<string, UserStats>();
  let currentUserStatsData: UserStats | undefined;

  for (const line of output.split(/\r?\n/)) {
    if (!line) {
      continue;
    }

    const commitFilesStatsData = parseNumstatLine(line);
    if (!commitFilesStatsData) {
      currentUserStatsData = getOrCreateUserStats(userStatsData, line);
      continue;
    }

    if (currentUserStatsData) {
      currentUserStatsData.addedLines += commitFilesStatsData.addedLines;
      currentUserStatsData.deletedLines += commitFilesStatsData.deletedLines;
      currentUserStatsData.modifiedFileCount += 1;
    }
  }

  return Array.from(userStatsData.values()).sort((left, right) => right.addedLines - left.addedLines);
}

function parseDetailed(output: string): UserStats[] {
  const userStatsData = new Map<string, UserStats>();
  let currentUserStatsData: UserStats | undefined;

  for (const line of output.split(/\r?\n/)) {
    if (line.startsWith(detailedSeparator)) {
      const parts = line.split(detailedSeparator);
      if (parts.length >= 4) {
        const hash = parts[1];
        const date = parts[2];
        const author = parts.slice(3).join(detailedSeparator);
        currentUserStatsData = getOrCreateUserStats(userStatsData, author);
        currentUserStatsData.commitCount += 1;
        currentUserStatsData.commits.push({
          hash,
          date,
          addedLines: 0,
          deletedLines: 0,
          modifiedFileCount: 0,
          files: []
        });
      }
      continue;
    }

    if (!line) {
      continue;
    }

    const commitFilesStatsData = parseNumstatLine(line);
    if (!commitFilesStatsData || !currentUserStatsData) {
      continue;
    }

    currentUserStatsData.addedLines += commitFilesStatsData.addedLines;
    currentUserStatsData.deletedLines += commitFilesStatsData.deletedLines;
    currentUserStatsData.modifiedFileCount += 1;

    const commitStats = currentUserStatsData.commits.at(-1);
    if (commitStats) {
      commitStats.files.push(commitFilesStatsData);
      commitStats.addedLines += commitFilesStatsData.addedLines;
      commitStats.deletedLines += commitFilesStatsData.deletedLines;
      commitStats.modifiedFileCount += 1;
    }
  }

  return Array.from(userStatsData.values());
}

function parseNumstatLine(line: string): CommitFilesStats | undefined {
  const parts = line.split("\t");
  if (parts.length < 3) {
    return undefined;
  }

  return {
    addedLines: parseGitNumber(parts[0]),
    deletedLines: parseGitNumber(parts[1]),
    fileName: parts.slice(2).join("\t")
  };
}

function getOrCreateUserStats(userStatsData: Map<string, UserStats>, author: string): UserStats {
  const existing = userStatsData.get(author);
  if (existing) {
    return existing;
  }

  const created: UserStats = {
    author,
    addedLines: 0,
    deletedLines: 0,
    modifiedFileCount: 0,
    commitCount: 0,
    commits: []
  };
  userStatsData.set(author, created);
  return created;
}

async function getRepoPath(cwd: string, gitPath: string): Promise<string> {
  const commandResult = await runGit(cwd, gitPath, ["rev-parse", "--show-toplevel"], gitRepositoryTimeoutMs);
  if (commandResult.exitCode === 0) {
    return commandResult.output.trim() || cwd;
  }
  return cwd;
}

function commandFailure(commandResult: CommandResult): GitMetricsFailure | undefined {
  if (commandResult.timedOut) {
    return failure(
      "Git metrics timed out",
      "The repository or date range is large. Try a smaller date range or Fast Summary.",
      commandDetails(commandResult)
    );
  }

  if (commandResult.exceptionMessage) {
    return failure(
      "Unable to run Git",
      "Check the Git executable configured in VS Code settings.",
      commandDetails(commandResult),
      true
    );
  }

  if (commandResult.exitCode !== 0) {
    const details = commandDetails(commandResult);
    const reason: GitFailureReason = details.toLowerCase().includes("not a git repository")
      ? "NOT_GIT_REPOSITORY"
      : "COMMAND_FAILED";
    return gitFailureToResult(reason, details);
  }

  return undefined;
}

function gitFailureToResult(reason: GitFailureReason, details?: string): GitMetricsFailure {
  const summary = summarize(details);
  switch (reason) {
    case "NOT_GIT_REPOSITORY":
      return failure(
        "Current project is not a Git repository",
        "Open a project that contains a .git directory, or select the correct repository root.",
        details
      );
    case "GIT_UNAVAILABLE":
      return failure("Unable to run Git", "Check the Git executable configured in VS Code settings.", details, true);
    case "TIMEOUT":
      return failure(
        "Git metrics timed out",
        "The repository or date range is large. Try a smaller date range or Fast Summary.",
        details
      );
    case "COMMAND_FAILED":
      return failure("Git metrics failed", `Git returned an error: ${summary}`, details);
  }
}

function failure(title: string, message: string, details?: string, notify = false): GitMetricsFailure {
  return {
    kind: "failure",
    title,
    message,
    details,
    notify
  };
}

function summarize(details?: string): string {
  return (
    details
      ?.split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith("Exit code:"))
      ?.slice(0, 240) ?? "Unknown Git error."
  );
}

function commandDetails(commandResult: CommandResult): string {
  const lines: string[] = [];
  if (commandResult.exitCode !== null) {
    lines.push(`Exit code: ${commandResult.exitCode}`);
  }
  if (commandResult.timedOut) {
    lines.push("Timed out.");
  }
  if (commandResult.exceptionMessage) {
    lines.push(commandResult.exceptionMessage);
  }
  if (commandResult.output.trim()) {
    lines.push(commandResult.output.trim());
  }
  return lines.join("\n");
}

function isEmptyRepositoryLog(commandResult: CommandResult): boolean {
  return commandResult.exitCode === 128 && commandResult.output.toLowerCase().includes("does not have any commits yet");
}

export function normalizeSelectedPathsText(currentPaths: string, selectedPaths: string[]): string {
  return normalizePathFilterText([currentPaths, ...selectedPaths].join("\n"));
}

function parseBranchLines(output: string): string[] {
  return Array.from(
    new Set(
      output
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));
}

function parseGitNumber(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getCurrentWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }

  const activeUri = vscode.window.activeTextEditor?.document.uri;
  const activeFolder = activeUri ? vscode.workspace.getWorkspaceFolder(activeUri) : undefined;
  return activeFolder ?? folders[0];
}

function getConfiguredGitPath(): string {
  const configuredPath = vscode.workspace.getConfiguration("gitMetrics").get<string>("gitPath");
  return configuredPath?.trim() || "git";
}

function runGit(cwd: string, gitPath: string, args: string[], timeoutMs: number): Promise<CommandResult> {
  return new Promise((resolve) => {
    let resolved = false;
    let output = "";
    let outputBytes = 0;
    let timedOut = false;

    const child = spawn(gitPath, args, {
      cwd,
      windowsHide: true
    });

    const finish = (result: CommandResult) => {
      if (resolved) {
        return;
      }
      resolved = true;
      clearTimeout(timeout);
      resolve(result);
    };

    const appendOutput = (chunk: Buffer) => {
      outputBytes += chunk.byteLength;
      if (outputBytes <= maxGitOutputBytes) {
        output += chunk.toString("utf8");
      }
    };

    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.stdout.on("data", appendOutput);
    child.stderr.on("data", appendOutput);
    child.on("error", (error) => {
      finish({
        exitCode: null,
        output,
        timedOut,
        exceptionMessage: error.message
      });
    });
    child.on("close", (exitCode) => {
      finish({
        exitCode,
        output,
        timedOut
      });
    });
  });
}
