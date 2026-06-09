<svelte:options runes={true} />

<script lang="ts">
  import { onMount } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import type { GitStatsState, GitStatsViewData, StatsMode } from "@git-stats/shared/model";
  import Actions from "./components/Actions.svelte";
  import Controls from "./components/Controls.svelte";
  import StatePanel from "./components/StatePanel.svelte";
  import StatsTable from "./components/StatsTable.svelte";
  import SummaryPanel from "./components/SummaryPanel.svelte";
  import { formatDateRange, parseDateRange, rangeForPreset } from "./datePresets";
  import {
    columnsForMode,
    defaultSortForMode,
    filterRows,
    sortRows,
    statusTextForRows,
    summaryTotalsForRows,
    valueForColumn
  } from "./table";
  import type { DatePreset, HostMessage, SortKey, SortState, StatePanelData } from "./types";
  import { normalizeViewState, viewStateFromValues } from "./viewState";
  import { getVsCodeApi } from "./vscode";

  const vscode = getVsCodeApi();
  const initialState = normalizeViewState(vscode.getState() ?? window.__INITIAL_STATE__);

  let mode: StatsMode = $state(initialState.mode);
  let exclude = $state(initialState.exclude);
  let dateRange = $state(initialState.dateRange);
  let authorFilter = $state(initialState.authorFilter);
  let dateRangeInvalid = $state(false);
  let loading = $state(false);
  let currentData = $state.raw<GitStatsViewData | null>(null);
  let statePanel = $state.raw<StatePanelData | null>(null);
  let sortState: SortState = $state(defaultSortForMode(initialState.mode));
  const selectedAuthors = new SvelteSet<string>();
  let lastSelectedIndex = $state(-1);

  let sourceRows = $derived(currentData?.rows ?? []);
  let currentColumns = $derived(columnsForMode(currentData ? currentData.mode : mode));
  let filteredRows = $derived(filterRows(sourceRows, authorFilter));
  let visibleRows = $derived(sortRows(filteredRows, sortState));
  let selectedRows = $derived(visibleRows.filter((row) => selectedAuthors.has(row.author)));
  let summaryTotals = $derived(summaryTotalsForRows(visibleRows));
  let hasRows = $derived(visibleRows.length > 0);
  let emptyText = $derived(
    sourceRows.length === 0 ? "No Git changes in this date range." : "No rows match the author filter."
  );
  let statusText = $derived(getStatusText());

  onMount(() => {
    applyState(vscode.getState() ?? window.__INITIAL_STATE__);
    vscode.postMessage({
      type: "ready",
      payload: readState()
    });
  });

  function handleMessage(event: MessageEvent<HostMessage>) {
    const message = event.data;

    if (message.type === "loading") {
      applyState(message.payload);
      loading = true;
      dateRangeInvalid = false;
      statePanel = null;
      return;
    }

    if (message.type === "result") {
      applyState(message.payload.state);
      currentData = message.payload.result;
      sortState = defaultSortForMode(currentData.mode);
      selectedAuthors.clear();
      lastSelectedIndex = -1;
      loading = false;
      statePanel = null;
      return;
    }

    if (message.type === "state") {
      applyState(message.payload.state);
      showState(message.payload);
      return;
    }

    if (message.type === "requestSnapshot") {
      if (message.payload?.action === "copySelected") {
        postSnapshot("copy", true);
      } else if (message.payload?.action === "copyAll") {
        postSnapshot("copy", false);
      } else if (message.payload?.action === "exportCsv") {
        postSnapshot("exportCsv", false);
      }
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isEditableTarget(event.target)) {
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c" && selectedRows.length > 0) {
      event.preventDefault();
      postSnapshot("copy", true);
    }
  }

  function refresh(event: SubmitEvent) {
    event.preventDefault();

    const parsedRange = parseDateRange(dateRange);
    if (!parsedRange) {
      dateRangeInvalid = true;
      showState({
        title: "Invalid date range",
        message: "Use yyyy-MM-dd - yyyy-MM-dd.",
        severity: "error"
      });
      return;
    }

    dateRangeInvalid = false;
    dateRange = formatDateRange(parsedRange);
    const nextState = readState();
    vscode.setState(nextState);
    vscode.postMessage({
      type: "refresh",
      payload: nextState
    });
  }

  function readState(): GitStatsState {
    return viewStateFromValues(mode, exclude, dateRange, authorFilter);
  }

  function applyState(state: Partial<GitStatsState> | undefined) {
    if (!state) {
      return;
    }

    const normalizedState = normalizeViewState(state);
    mode = normalizedState.mode;
    exclude = normalizedState.exclude;
    dateRange = normalizedState.dateRange;
    authorFilter = normalizedState.authorFilter;
    saveState();
  }

  function saveState() {
    vscode.setState(readState());
  }

  function updateDateRange(value: string) {
    dateRange = value;
    dateRangeInvalid = false;
    saveState();
  }

  function updateAuthorFilter(value: string) {
    authorFilter = value;
    saveState();
  }

  function updateMode(value: StatsMode) {
    mode = value;
    saveState();
  }

  function updateExclude(value: string) {
    exclude = value;
    saveState();
  }

  function applyPreset(preset: DatePreset) {
    dateRange = formatDateRange(rangeForPreset(preset));
    dateRangeInvalid = false;
    saveState();
  }

  function showState(panel: StatePanelData) {
    currentData = null;
    selectedAuthors.clear();
    lastSelectedIndex = -1;
    loading = false;
    statePanel = {
      title: panel.title || "Git Stats",
      message: panel.message || "",
      details: panel.details,
      severity: panel.severity
    };
  }

  function toggleSort(key: SortKey) {
    if (sortState.key === key) {
      sortState = {
        key,
        direction: sortState.direction === "asc" ? "desc" : "asc"
      };
      return;
    }

    sortState = {
      key,
      direction: key === "author" ? "asc" : "desc"
    };
  }

  function selectRow(author: string, index: number, event: MouseEvent) {
    if (event.shiftKey && lastSelectedIndex >= 0 && lastSelectedIndex < visibleRows.length) {
      const [start, end] = [lastSelectedIndex, index].sort((left, right) => left - right);
      replaceSelectedAuthors(visibleRows.slice(start, end + 1).map((row) => row.author));
    } else if (event.metaKey || event.ctrlKey) {
      if (selectedAuthors.has(author)) {
        selectedAuthors.delete(author);
      } else {
        selectedAuthors.add(author);
      }
    } else {
      replaceSelectedAuthors([author]);
    }

    lastSelectedIndex = index;
  }

  function postSnapshot(type: "copy" | "exportCsv", selectedOnly: boolean) {
    const rows = selectedOnly ? selectedRows : visibleRows;

    vscode.postMessage({
      type,
      payload: {
        selectedOnly,
        snapshot: {
          headers: currentColumns.map((column) => column.title),
          rows: rows.map((row) => currentColumns.map((column) => valueForColumn(row, column.key)))
        }
      }
    });
  }

  function openSettings() {
    vscode.postMessage({ type: "openSettings" });
  }

  function replaceSelectedAuthors(authors: Iterable<string>) {
    selectedAuthors.clear();
    for (const author of authors) {
      selectedAuthors.add(author);
    }
  }

  function getStatusText(): string {
    if (loading) {
      return "Loading Git history...";
    }
    if (statePanel) {
      return statePanel.title;
    }
    if (!currentData) {
      return "Loading...";
    }
    if (!hasRows) {
      return "No rows";
    }
    return statusTextForRows(currentData.mode, summaryTotals);
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    return target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
  }
</script>

<svelte:window onmessage={handleMessage} onkeydown={handleKeydown} />

<main class="app">
  <Controls
    {mode}
    {dateRange}
    {authorFilter}
    {exclude}
    {dateRangeInvalid}
    {loading}
    onRefresh={refresh}
    onDateRangeInput={updateDateRange}
    onAuthorFilterInput={updateAuthorFilter}
    onModeChange={updateMode}
    onExcludeInput={updateExclude}
    onPreset={applyPreset}
  />

  <Actions
    {hasRows}
    selectedCount={selectedRows.length}
    onCopySelected={() => postSnapshot("copy", true)}
    onCopyAll={() => postSnapshot("copy", false)}
    onExportCsv={() => postSnapshot("exportCsv", false)}
    onOpenSettings={openSettings}
  />

  {#if hasRows}
    <SummaryPanel mode={currentData?.mode ?? mode} totals={summaryTotals} />
  {/if}

  <div class="status">{statusText}</div>

  {#if statePanel}
    <StatePanel panel={statePanel} />
  {/if}

  <StatsTable
    columns={currentColumns}
    rows={visibleRows}
    {sortState}
    {selectedAuthors}
    emptyText={statePanel ? "No rows" : emptyText}
    onSort={toggleSort}
    onSelectRow={selectRow}
  />
</main>
