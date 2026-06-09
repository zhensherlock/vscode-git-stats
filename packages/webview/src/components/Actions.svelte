<svelte:options runes={true} />

<script lang="ts">
  interface Props {
    hasRows: boolean;
    selectedCount: number;
    onCopySelected(): void;
    onCopyAll(): void;
    onExportCsv(): void;
    onOpenSettings(): void;
  }

  let { hasRows, selectedCount, onCopySelected, onCopyAll, onExportCsv, onOpenSettings }: Props = $props();
</script>

<section class="actions" aria-label="Table actions">
  <button type="button" disabled={selectedCount === 0} onclick={onCopySelected}>Copy Selected</button>
  <button type="button" disabled={!hasRows} onclick={onCopyAll}>Copy All</button>
  <button type="button" disabled={!hasRows} onclick={onExportCsv}>Export CSV</button>
  <button type="button" title="Open Git Stats settings" onclick={onOpenSettings}>Settings</button>
</section>
