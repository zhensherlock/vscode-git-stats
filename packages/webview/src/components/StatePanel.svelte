<svelte:options runes={true} />

<script lang="ts">
  import type { StatePanelData } from "../types";

  interface Props {
    panel: StatePanelData;
  }

  let { panel }: Props = $props();
</script>

<section class="state" class:state-error={panel.severity === "error"}>
  <strong>{panel.title}</strong>
  <p>{panel.message}</p>
  {#if panel.details}
    <pre>{panel.details}</pre>
  {/if}
</section>
