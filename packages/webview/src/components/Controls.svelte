<svelte:options runes={true} />

<script lang="ts">
  import { MODE_DETAILED, MODE_FAST_SUMMARY, type StatsMode } from "@git-stats/shared/model";
  import type { DatePreset } from "../types";

  interface Props {
    mode: StatsMode;
    dateRange: string;
    authorFilter: string;
    exclude: string;
    dateRangeInvalid: boolean;
    loading: boolean;
    onRefresh(event: SubmitEvent): void;
    onDateRangeInput(value: string): void;
    onAuthorFilterInput(value: string): void;
    onModeChange(value: StatsMode): void;
    onExcludeInput(value: string): void;
    onPreset(value: DatePreset): void;
  }

  let {
    mode,
    dateRange,
    authorFilter,
    exclude,
    dateRangeInvalid,
    loading,
    onRefresh,
    onDateRangeInput,
    onAuthorFilterInput,
    onModeChange,
    onExcludeInput,
    onPreset
  }: Props = $props();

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

  function selectedMode(event: Event): StatsMode {
    return controlValue(event) === MODE_DETAILED ? MODE_DETAILED : MODE_FAST_SUMMARY;
  }
</script>

<form class="toolbar" onsubmit={onRefresh}>
  <label class="field field-range">
    <span>Date Range</span>
    <input
      class:invalid={dateRangeInvalid}
      type="text"
      required
      spellcheck="false"
      placeholder="yyyy-MM-dd - yyyy-MM-dd"
      value={dateRange}
      oninput={(event) => onDateRangeInput(controlValue(event))}
    />
  </label>
  <label class="field">
    <span>Author</span>
    <input
      type="search"
      spellcheck="false"
      placeholder="Filter author"
      value={authorFilter}
      oninput={(event) => onAuthorFilterInput(controlValue(event))}
    />
  </label>
  <div class="preset-row" aria-label="Date presets">
    <button type="button" onclick={() => onPreset("thisWeek")}>This Week</button>
    <button type="button" onclick={() => onPreset("lastSevenDays")}>Last 7 Days</button>
    <button type="button" onclick={() => onPreset("thisMonth")}>This Month</button>
  </div>
  <label class="field">
    <span>Mode</span>
    <select value={mode} onchange={(event) => onModeChange(selectedMode(event))}>
      <option value={MODE_FAST_SUMMARY}>Fast Summary</option>
      <option value={MODE_DETAILED}>Detailed</option>
    </select>
  </label>
  <label class="field field-exclude">
    <span>Excluded Paths</span>
    <textarea
      rows="3"
      spellcheck="false"
      placeholder="vendor&#10;build/generated"
      value={exclude}
      oninput={(event) => onExcludeInput(controlValue(event))}
    ></textarea>
  </label>
  <button class="primary" type="submit" disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</button>
</form>
