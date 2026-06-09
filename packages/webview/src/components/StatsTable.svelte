<svelte:options runes={true} />

<script lang="ts">
  import type { StatsTableRow } from "@git-stats/shared/model";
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
</script>

<div class="table-shell">
  {#if rows.length > 0}
    <table aria-label="Git stats">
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
              <button class:numeric={column.numeric} type="button" onclick={() => onSort(column.key)}>
                {column.title}{#if sortState.key === column.key}
                  {sortState.direction === "asc" ? "asc" : "desc"}{/if}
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
              <td class:numeric={column.numeric}>
                {#if typeof value === "number"}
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
