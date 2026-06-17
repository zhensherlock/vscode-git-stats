<svelte:options runes={true} />

<script lang="ts">
  import type { StatsTableRow } from "@git-metrics/shared/model";
  import { formatNumber, valueForColumn } from "../table";
  import type { Column, SortState } from "../types";

  interface Props {
    columns: Column[];
    rows: StatsTableRow[];
    sortState: SortState;
    selectedAuthors: ReadonlySet<string>;
    emptyText: string;
    onSort(key: Column["key"]): void;
    onSelectRow(author: string, index: number, event: MouseEvent): void;
  }

  let { columns, rows, sortState, selectedAuthors, emptyText, onSort, onSelectRow }: Props = $props();

  function columnLabel(column: Column): string {
    if (column.key === "addedLines") {
      return "+";
    }
    if (column.key === "deletedLines") {
      return "-";
    }
    if (column.key === "modifiedFileCount") {
      return "Files";
    }
    return column.title;
  }

  function initialsFor(author: string): string {
    const parts = author.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return "--";
    }
    const initials = parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[parts.length - 1][0]}`;
    return initials.toUpperCase();
  }

  function avatarHue(author: string): number {
    let hash = 0;
    for (const character of author) {
      hash = (hash << 5) - hash + character.charCodeAt(0);
      hash |= 0;
    }
    return Math.abs(hash) % 360;
  }

  function hasMetricValue(value: string | number): boolean {
    return typeof value === "number" && value !== 0;
  }
</script>

<div class="table-shell">
  {#if rows.length > 0}
    <table aria-label="Git metrics">
      <thead>
        <tr>
          {#each columns as column (column.key)}
            <th
              class:numeric={column.numeric}
              aria-sort={sortState.key === column.key
                ? sortState.direction === "asc"
                  ? "ascending"
                  : "descending"
                : undefined}
            >
              <button
                class:numeric={column.numeric}
                type="button"
                title={column.title}
                onclick={() => onSort(column.key)}
              >
                {columnLabel(column)}{#if sortState.key === column.key}
                  <span class={`sort-indicator ${sortState.direction}`} aria-hidden="true"></span>{/if}
              </button>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each rows as row, index (row.author)}
          <tr
            data-author={row.author}
            tabindex="0"
            aria-selected={selectedAuthors.has(row.author) ? "true" : "false"}
            onclick={(event) => onSelectRow(row.author, index, event)}
          >
            {#each columns as column (column.key)}
              {@const value = valueForColumn(row, column.key)}
              <td
                class:numeric={column.numeric}
                class:metric-added={column.key === "addedLines" && hasMetricValue(value)}
                class:metric-deleted={column.key === "deletedLines" && hasMetricValue(value)}
                class:metric-files={column.key === "modifiedFileCount"}
                class:metric-commits={column.key === "commitCount" && hasMetricValue(value)}
                class:zero={typeof value === "number" && value === 0}
              >
                {#if column.key === "author"}
                  <span class="author-person">
                    <span class="author-avatar" style={`--avatar-hue: ${avatarHue(row.author)}deg`}>
                      {initialsFor(row.author)}
                    </span>
                    <span class="author-name">{value}</span>
                  </span>
                {:else if typeof value === "number"}
                  {formatNumber(value)}
                {:else}
                  {value}
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <div class="empty">{emptyText}</div>
  {/if}
</div>
