<svelte:options runes={true} />

<script lang="ts">
  type IconName =
    | "branch"
    | "calendar"
    | "chevronDown"
    | "copy"
    | "copyAll"
    | "csv"
    | "folder"
    | "gear"
    | "more"
    | "refresh"
    | "user";

  interface Props {
    name: IconName;
  }

  let { name }: Props = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#if name === "calendar"}
    <rect x="4" y="5" width="16" height="15" rx="2"></rect>
    <path d="M8 3v4M16 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"></path>
  {:else if name === "branch"}
    <circle cx="6" cy="6" r="2"></circle>
    <circle cx="18" cy="6" r="2"></circle>
    <circle cx="6" cy="18" r="2"></circle>
    <path d="M6 8v8M8 6h4a4 4 0 0 1 4 4v0"></path>
  {:else if name === "user"}
    <circle cx="12" cy="8" r="3.25"></circle>
    <path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path>
  {:else if name === "folder"}
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"></path>
  {:else if name === "refresh"}
    <path d="M20 7v5h-5"></path>
    <path d="M19 12a7 7 0 1 1-2.05-4.95L20 10"></path>
  {:else if name === "more"}
    <circle class="icon-fill" cx="12" cy="5" r="1.6"></circle>
    <circle class="icon-fill" cx="12" cy="12" r="1.6"></circle>
    <circle class="icon-fill" cx="12" cy="19" r="1.6"></circle>
  {:else if name === "copy"}
    <path d="M8 7h9.5v13H8z"></path>
    <path d="M5 17V4h9.5"></path>
  {:else if name === "copyAll"}
    <path d="M9 5h8v11H9z"></path>
    <path d="M6 8h8v11H6z"></path>
    <path d="M12 2h8v11"></path>
  {:else if name === "csv"}
    <path d="M7 3.5h7l3 3V20.5H7z"></path>
    <path d="M14 3.5V7h3"></path>
    <text x="12" y="16" text-anchor="middle">CSV</text>
  {:else if name === "gear"}
    <circle cx="12" cy="12" r="3.5"></circle>
    <path
      d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.15 2.15M16.55 16.55l2.15 2.15M18.7 5.3l-2.15 2.15M7.45 16.55 5.3 18.7"
    ></path>
  {:else if name === "chevronDown"}
    <path d="m7 9 5 5 5-5"></path>
  {/if}
</svg>
