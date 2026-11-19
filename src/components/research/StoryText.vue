<template>
  <div class="story-text">
    <p v-for="(paragraph, p) in paragraphs" :key="p">
      <template v-for="(line, l) in paragraph" :key="l">
        <br v-if="l > 0" />
        <template v-for="(part, i) in line" :key="i">
          <a v-if="part.url?.startsWith('/')" :href="part.url">{{ part.text }}</a>
          <a v-else-if="part.url" :href="part.url" target="_blank" rel="noreferrer noopener">{{ part.text }}</a>
          <template v-else>{{ part.text }}</template>
        </template>
      </template>
    </p>
  </div>
</template>

<script setup>
// Renders story text without v-html: paragraphs (blank lines), line breaks, [label](url) links
// (also to this site, "/research/#<story-id>") and bare http(s) links. Anything else stays plain text.
import { computed } from "vue";

const props = defineProps({
  text: {
    type: String,
    default: "",
  },
});

const TOKEN = /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)|(https?:\/\/[^\s)\]]+)/g;

function parseLine(line) {
  const parts = [];
  let at = 0;
  for (const match of line.matchAll(TOKEN)) {
    if (match.index > at) parts.push({ text: line.slice(at, match.index) });
    if (match[1]) {
      parts.push({ text: match[1], url: match[2] });
    } else {
      const url = match[3].replace(/[.,;:!?]+$/, "");
      parts.push({ text: url.replace(/^https?:\/\/(www\.)?/, ""), url });
      at = match.index + url.length;
      continue;
    }
    at = match.index + match[0].length;
  }
  if (at < line.length) parts.push({ text: line.slice(at) });
  return parts;
}

const paragraphs = computed(() =>
  props.text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.split("\n").map(parseLine))
    .filter((paragraph) => paragraph.some((line) => line.length)),
);
</script>

<style scoped>
.story-text p {
  margin-bottom: 0.9em;
}

.story-text p:last-child {
  margin-bottom: 0;
}

.story-text a {
  color: #12806b;
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
  overflow-wrap: anywhere;
}
</style>
