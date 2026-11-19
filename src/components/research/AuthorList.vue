<template>
  <span class="author-list">
    <template v-for="(author, i) in list.names" :key="i">
      <template v-if="i > 0">{{ author.gap ? ", …, " : ", " }}</template>
      <strong v-if="author.me" class="author-me">{{ author.name }}</strong>
      <template v-else>{{ author.name }}</template>
    </template>
    <template v-if="list.more"> and {{ list.more }} more</template>
  </span>
</template>

<script setup>
import { computed } from "vue";
import { shortAuthors } from "../../data/research/index.js";

const props = defineProps({
  work: {
    type: Object,
    required: true,
  },
  max: {
    type: Number,
    default: 8,
  },
});

const list = computed(() => {
  const { names, more } = shortAuthors(props.work, props.max);
  // Mark the jump when I was added after a cut list ("A, B, …, Me").
  const marked = names.map((author, i) => ({
    ...author,
    gap: i > 0 && author.me && props.work.position > i + 1,
  }));
  return { names: marked, more };
});
</script>

<style scoped>
.author-me {
  color: #1f2d3a;
  font-weight: 700;
}
</style>
