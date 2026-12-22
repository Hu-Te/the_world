<script setup lang="ts">
const icons = {
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  star: 'M12 2l3 6.5 7 .95-5.1 5 1.25 7L12 18l-6.15 3.45 1.25-7L2 9.45l7-.95z',
  arrow: 'M5 19 19 5M6 5h13v13',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm4 12 5 5L20 6',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  play: 'M5 3v18l15-9z',
  storage: 'M3 14l3-9h12l3 9v5H3zM3 14h18m-4 2.5h.1m-4.1 0h.1',
  refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
  folder: 'M3 6h6l2 3h10v11H3zM3 12h18',
}
defineProps<{ name: keyof typeof icons }>()
</script>

<template>
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="icons[name]" />
  </svg>
</template>
