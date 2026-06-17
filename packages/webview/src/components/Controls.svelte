<svelte:options runes={true} />

<script lang="ts">
  import {
    BRANCH_SCOPE_ALL_LOCAL,
    BRANCH_SCOPE_CUSTOM,
    BRANCH_SCOPE_CURRENT,
    BRANCH_SCOPE_HEAD,
    BRANCH_SCOPE_SELECTED,
    branchRef,
    customRevisionRange,
    selectableBranchRefs,
    selectedBranchFromRef,
    selectedBranchesFromRefs,
    type BranchInfo,
    type BranchRef,
    type BranchScope
  } from "@git-metrics/shared/model";
  import Icon from "./Icon.svelte";
  import type { DatePreset } from "../types";

  type OpenPanel = "date" | "branch" | "author" | "paths" | null;

  interface Props {
    dateRange: string;
    authorFilter: string;
    pathFilter: string;
    branchScope: BranchScope;
    branchInfo: BranchInfo;
    availableAuthors: string[];
    dateRangeInvalid: boolean;
    onDateRangeInput(value: string): void;
    onAuthorFilterInput(value: string): void;
    onPathFilterInput(value: string): void;
    onBranchScopeChange(value: BranchScope): void;
    onPreset(value: DatePreset): void;
    onApplyDateRange(): void;
    onClearDateRange(): void;
    onApplyPathFilter(): void;
    onClearPathFilter(): void;
    onRequestPathSelection(): void;
  }

  let {
    dateRange,
    authorFilter,
    pathFilter,
    branchScope,
    branchInfo,
    availableAuthors,
    dateRangeInvalid,
    onDateRangeInput,
    onAuthorFilterInput,
    onPathFilterInput,
    onBranchScopeChange,
    onPreset,
    onApplyDateRange,
    onClearDateRange,
    onApplyPathFilter,
    onClearPathFilter,
    onRequestPathSelection
  }: Props = $props();

  let openPanel: OpenPanel = $state(null);
  let customRevision = $state("");

  let branchRefs = $derived(selectableBranchRefs(branchInfo));
  let currentBranch = $derived(currentBranchRef());
  let branchSelectSize = $derived(Math.min(branchRefs.length, 6));
  let authorValue = $derived(displayTokenList(authorFilter));
  let pathsValue = $derived(displayTokenList(pathFilter));
  let branchValue = $derived(branchScopeActiveValue(branchScope));
  let selectedBranchRefNames = $derived(selectedBranchRefNameSet(branchScope));

  function togglePanel(panel: OpenPanel) {
    if (panel === "branch" && openPanel !== "branch") {
      customRevision = branchScope.type === BRANCH_SCOPE_CUSTOM ? branchScope.revisionRange : "";
    }
    openPanel = openPanel === panel ? null : panel;
  }

  function controlValue(event: Event): string {
    const target = event.currentTarget;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return target.value;
    }
    return "";
  }

  function applyScope(scope: BranchScope) {
    onBranchScopeChange(scope);
    openPanel = null;
  }

  function applySingleBranch(branchRef: BranchRef) {
    const selectedBranch = selectedBranchFromRef(branchRef);
    if (selectedBranch) {
      applyScope({ type: BRANCH_SCOPE_SELECTED, branches: [selectedBranch] });
    }
  }

  function applySelectedBranches(event: Event) {
    const target = event.currentTarget;
    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    const selectedRefNames = new Set(Array.from(target.selectedOptions).map((option) => option.value));
    const selectedRefs = branchRefs.filter((ref) => selectedRefNames.has(ref.refName));
    onBranchScopeChange(selectedBranchesFromRefs(selectedRefs));
  }

  function applyCustomRevision() {
    const scope = customRevisionRange(customRevision);
    if (scope) {
      applyScope(scope);
    }
  }

  function applyAuthor(author: string) {
    onAuthorFilterInput(author);
    openPanel = null;
  }

  function clearAuthor() {
    onAuthorFilterInput("");
    openPanel = null;
  }

  function applyPresetAndClose(preset: DatePreset) {
    onPreset(preset);
    openPanel = null;
  }

  function applyDateRange() {
    onApplyDateRange();
    openPanel = null;
  }

  function applyPathFilter() {
    onApplyPathFilter();
    openPanel = null;
  }

  function clearDateRange() {
    onClearDateRange();
    openPanel = null;
  }

  function clearPathFilter() {
    onClearPathFilter();
    openPanel = null;
  }

  function requestPathSelectionAndClose() {
    onRequestPathSelection();
    openPanel = null;
  }

  function displayTokenList(value: string): string | undefined {
    const text = value
      .split(/\||\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
      .join(" | ");
    return text ? shorten(text) : undefined;
  }

  function branchScopeActiveValue(scope: BranchScope): string | undefined {
    if (scope.type === BRANCH_SCOPE_CURRENT) {
      return undefined;
    }
    if (scope.type === BRANCH_SCOPE_HEAD) {
      return "HEAD";
    }
    if (scope.type === BRANCH_SCOPE_ALL_LOCAL) {
      return "All Local Branches";
    }
    if (scope.type === BRANCH_SCOPE_CUSTOM) {
      return shorten(scope.revisionRange);
    }
    return shorten(scope.branches.map((branch) => branch.branchName).join(" | "));
  }

  function selectedBranchRefNameSet(scope: BranchScope): Set<string> {
    return new Set(scope.type === BRANCH_SCOPE_SELECTED ? scope.branches.map((branch) => branch.refName) : []);
  }

  function branchTooltip(scope: BranchScope): string {
    if (scope.type === BRANCH_SCOPE_CURRENT) {
      return branchInfo.currentBranch ? `Current branch: ${branchInfo.currentBranch}` : "Current Branch";
    }
    if (scope.type === BRANCH_SCOPE_HEAD) {
      return "HEAD";
    }
    if (scope.type === BRANCH_SCOPE_ALL_LOCAL) {
      return "All Local Branches";
    }
    if (scope.type === BRANCH_SCOPE_CUSTOM) {
      return `Custom revision range: ${scope.revisionRange}`;
    }
    return `Selected branches: ${scope.branches.map((branch) => branch.branchName).join(" | ")}`;
  }

  function branchGroupLabel(ref: BranchRef): string {
    return ref.type === "remote" ? `Remote: ${ref.name}` : ref.name;
  }

  function currentBranchScope(): BranchScope {
    return { type: BRANCH_SCOPE_CURRENT };
  }

  function currentBranchRef(): BranchRef | undefined {
    return branchInfo.currentBranch ? branchRef(branchInfo.currentBranch, "local") : undefined;
  }

  function shorten(value: string, maxLength = 24): string {
    return value.length <= maxLength ? value : `${value.slice(0, maxLength - 3)}...`;
  }
</script>

<section class="toolbar" aria-label="Git filters">
  <div class="filter-strip">
    <div class="filter-menu">
      <div class:active={Boolean(dateRange)} class="filter-chip">
        <button
          class="chip-main"
          type="button"
          title={dateRange ? `Date range: ${dateRange}` : "No date range filter"}
          onclick={() => togglePanel("date")}
        >
          <Icon name="calendar" />
          <span>Date</span>
          {#if dateRange}
            <strong>{dateRange}</strong>
          {/if}
          <span class="chip-chevron"><Icon name="chevronDown" /></span>
        </button>
      </div>

      {#if openPanel === "date"}
        <div class="popover date-popover">
          <input
            class:invalid={dateRangeInvalid}
            type="text"
            spellcheck="false"
            placeholder="yyyy-MM-dd - yyyy-MM-dd"
            value={dateRange}
            oninput={(event) => onDateRangeInput(controlValue(event))}
          />
          <div class="popover-actions">
            <button type="button" onclick={() => applyPresetAndClose("thisWeek")}>This Week</button>
            <button type="button" onclick={() => applyPresetAndClose("lastSevenDays")}>Last 7 Days</button>
            <button type="button" onclick={() => applyPresetAndClose("thisMonth")}>This Month</button>
          </div>
          <div class="popover-actions align-end">
            <button type="button" onclick={clearDateRange}>Clear</button>
            <button class="primary" type="button" onclick={applyDateRange}>Apply</button>
          </div>
        </div>
      {/if}
    </div>

    <div class="filter-menu">
      <div class:active={Boolean(branchValue)} class="filter-chip">
        <button
          class="chip-main"
          type="button"
          title={branchTooltip(branchScope)}
          onclick={() => togglePanel("branch")}
        >
          <Icon name="branch" />
          <span>Branch</span>
          {#if branchValue}
            <strong>{branchValue}</strong>
          {/if}
          <span class="chip-chevron"><Icon name="chevronDown" /></span>
        </button>
      </div>

      {#if openPanel === "branch"}
        <div class="popover branch-popover">
          <div class="popover-actions">
            <button type="button" onclick={() => applyScope(currentBranchScope())}>Current Branch</button>
            <button type="button" onclick={() => applyScope({ type: BRANCH_SCOPE_HEAD })}>HEAD</button>
            <button type="button" onclick={() => applyScope({ type: BRANCH_SCOPE_ALL_LOCAL })}
              >All Local Branches</button
            >
          </div>
          {#if currentBranch}
            <button class="menu-row" type="button" onclick={() => applySingleBranch(currentBranch)}
              >Current: {branchInfo.currentBranch}</button
            >
          {/if}
          {#if branchRefs.length > 0}
            <select multiple size={branchSelectSize} onchange={applySelectedBranches} aria-label="Select branches">
              {#each branchRefs as ref (ref.refName)}
                <option value={ref.refName} selected={selectedBranchRefNames.has(ref.refName)}
                  >{branchGroupLabel(ref)}</option
                >
              {/each}
            </select>
          {:else}
            <div class="empty-menu">No local branches</div>
          {/if}
          <div class="custom-row">
            <input
              type="text"
              spellcheck="false"
              placeholder="main..feature"
              value={customRevision}
              oninput={(event) => (customRevision = controlValue(event))}
            />
            <button type="button" onclick={applyCustomRevision}>Custom</button>
          </div>
        </div>
      {/if}
    </div>

    <div class="filter-menu">
      <div class:active={Boolean(authorValue)} class="filter-chip">
        <button
          class="chip-main"
          type="button"
          title={authorValue ? `User: ${authorFilter}` : "User"}
          onclick={() => togglePanel("author")}
        >
          <Icon name="user" />
          <span>User</span>
          {#if authorValue}
            <strong>{authorValue}</strong>
          {/if}
          <span class="chip-chevron"><Icon name="chevronDown" /></span>
        </button>
      </div>

      {#if openPanel === "author"}
        <div class="popover author-popover">
          {#if availableAuthors.length > 0}
            <div class="menu-list">
              {#each availableAuthors as author (author)}
                <button type="button" class="menu-row" onclick={() => applyAuthor(author)}>{author}</button>
              {/each}
            </div>
          {:else}
            <div class="empty-menu">No users</div>
          {/if}
          <textarea
            rows="3"
            spellcheck="false"
            placeholder="Ada&#10;Lin"
            value={authorFilter}
            oninput={(event) => onAuthorFilterInput(controlValue(event))}
          ></textarea>
          <div class="popover-actions align-end">
            <button type="button" onclick={clearAuthor}>Clear</button>
          </div>
        </div>
      {/if}
    </div>

    <div class="filter-menu">
      <div class:active={Boolean(pathsValue)} class="filter-chip">
        <button
          class="chip-main"
          type="button"
          title={pathsValue ? `Paths: ${pathFilter}` : "No path filter"}
          onclick={() => togglePanel("paths")}
        >
          <Icon name="folder" />
          <span>Paths</span>
          {#if pathsValue}
            <strong>{pathsValue}</strong>
          {/if}
          <span class="chip-chevron"><Icon name="chevronDown" /></span>
        </button>
      </div>

      {#if openPanel === "paths"}
        <div class="popover paths-popover">
          <textarea
            rows="4"
            spellcheck="false"
            placeholder="src&#10;docs"
            value={pathFilter}
            oninput={(event) => onPathFilterInput(controlValue(event))}
          ></textarea>
          <div class="popover-actions align-end">
            <button type="button" onclick={requestPathSelectionAndClose}>Select in Tree...</button>
            <button type="button" onclick={clearPathFilter}>Clear</button>
            <button class="primary" type="button" onclick={applyPathFilter}>Apply</button>
          </div>
        </div>
      {/if}
    </div>
  </div>
</section>
