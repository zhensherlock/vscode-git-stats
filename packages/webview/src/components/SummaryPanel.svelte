<svelte:options runes={true} />

<script lang="ts">
  import { MODE_DETAILED, type StatsMode } from "@git-stats/shared/model";
  import { formatNumber } from "../table";
  import type { SummaryTotals } from "../types";

  interface Props {
    mode: StatsMode;
    totals: SummaryTotals;
  }

  let { mode, totals }: Props = $props();
</script>

<section class="summary">
  <div>
    <span>Authors</span>
    <strong>{formatNumber(totals.authors)}</strong>
  </div>
  {#if mode === MODE_DETAILED}
    <div>
      <span>Commits</span>
      <strong>{formatNumber(totals.commits)}</strong>
    </div>
  {/if}
  <div>
    <span>Lines Added</span>
    <strong>{formatNumber(totals.added)}</strong>
  </div>
  <div>
    <span>Lines Deleted</span>
    <strong>{formatNumber(totals.deleted)}</strong>
  </div>
  <div>
    <span>Modified Files</span>
    <strong>{formatNumber(totals.files)}</strong>
  </div>
</section>
