<svelte:options runes={true} />

<script lang="ts">
  import { MODE_DETAILED, type StatsMode } from "@git-metrics/shared/model";
  import { formatNumber } from "../table";
  import type { SummaryTotals } from "../types";

  interface Props {
    mode: StatsMode;
    totals: SummaryTotals;
  }

  let { mode, totals }: Props = $props();
</script>

<section class="summary">
  <div class="summary-card metric-authors">
    <span>Authors</span>
    <strong>{formatNumber(totals.authors)}</strong>
  </div>
  {#if mode === MODE_DETAILED}
    <div class="summary-card metric-commits">
      <span>Commits</span>
      <strong>{formatNumber(totals.commits)}</strong>
    </div>
  {/if}
  <div class="summary-card metric-added">
    <span>Added</span>
    <strong>{formatNumber(totals.added)}</strong>
  </div>
  <div class="summary-card metric-deleted">
    <span>Deleted</span>
    <strong>{formatNumber(totals.deleted)}</strong>
  </div>
  <div class="summary-card metric-files">
    <span>Files</span>
    <strong>{formatNumber(totals.files)}</strong>
  </div>
</section>
