<template>
  <section id="publications" class="page-section research-publications">
    <div class="container">
      <h2 class="section-title mb-4">All publications</h2>

      <div class="pub-filters">
        <div class="pub-filters-row">
          <label class="pub-search">
            <i class="fas fa-search" aria-hidden="true"></i>
            <span class="visually-hidden">Search publications</span>
            <input v-model.trim="query" type="search" placeholder="Search title, author, journal…" />
          </label>

          <div class="pub-kinds" role="group" aria-label="Type of output">
            <button
              v-for="option in kindOptions"
              :key="option.id"
              type="button"
              class="pub-kind"
              :class="{ active: kind === option.id }"
              :aria-pressed="kind === option.id"
              @click="kind = option.id"
            >
              {{ option.label }} <span class="pub-count">{{ option.count }}</span>
            </button>
          </div>
        </div>

        <div class="pub-filters-row">
          <div class="pub-topics" role="group" aria-label="Topics">
            <button
              v-for="topic in topics"
              :key="topic.id"
              type="button"
              class="pub-chip"
              :class="{ active: selectedTopics.includes(topic.id) }"
              :aria-pressed="selectedTopics.includes(topic.id)"
              @click="toggleTopic(topic.id)"
            >
              <i :class="topic.icon" aria-hidden="true"></i> {{ topic.label }}
            </button>
          </div>
          <div class="pub-toggles">
            <label class="pub-toggle">
              <input v-model="featuredOnly" type="checkbox" />
              <i class="fa-solid fa-star pub-star" aria-hidden="true"></i> Highlight
            </label>
            <label class="pub-toggle">
              <input v-model="leadOnly" type="checkbox" />
              Lead author
            </label>
            <label class="pub-toggle">
              <input v-model="storyOnly" type="checkbox" />
              With a story
            </label>
            <label class="pub-sort">
              <span class="visually-hidden">Sort by</span>
              <select v-model="sort">
                <option value="date">Newest first</option>
                <option value="citations">Most cited</option>
              </select>
            </label>
          </div>
        </div>

        <div class="pub-status">
          <span>{{ filtered.length }} of {{ works.length }}</span>
          <button v-if="isFiltered" type="button" class="btn btn-link btn-sm p-0" @click="reset">
            Reset filters
          </button>
        </div>
      </div>

      <p v-if="!filtered.length" class="pub-empty">No publication matches these filters.</p>

      <div v-for="group in groups" :key="group.label" class="pub-group">
        <h3 class="pub-group-label">{{ group.label }}</h3>
        <ol class="pub-items list-unstyled">
          <li
            v-for="work in group.works"
            :id="work.key"
            :key="work.id"
            class="pub-item"
            :class="{ 'is-featured': work.featured, 'is-open': openKey === work.key }"
          >
            <span v-if="work.featured" class="pub-highlight" title="Highlight" aria-label="Highlight">
              <i class="fa-solid fa-star" aria-hidden="true"></i>
            </span>
            <div class="pub-row" :class="{ 'is-expandable': work.story }" @click="toggleFromRow($event, work)">
              <img
                v-if="work.image"
                :src="work.image.src"
                :alt="work.image.alt"
                :title="work.image.credit"
                class="pub-thumb"
                :class="`is-${work.image.kind}`"
                loading="lazy"
              />
              <div v-else class="pub-thumb pub-thumb-empty" aria-hidden="true">
                <i :class="placeholderIcon(work)"></i>
              </div>
              <div class="pub-body">
                <h4 class="pub-title">
                  <button
                    v-if="work.story"
                    type="button"
                    :aria-expanded="openKey === work.key"
                    @click.stop="toggle(work)"
                  >
                    {{ work.title }}
                  </button>
                  <a v-else :href="work.mainUrl ?? work.doiUrl" target="_blank" rel="noreferrer noopener">
                    {{ work.title }}
                  </a>
                </h4>
                <p class="pub-authors"><AuthorList :work="work" :max="6" /></p>
                <p class="pub-meta">
                  <em v-if="work.venue">{{ work.venue }}</em>
                  <span v-if="work.venue" aria-hidden="true"> · </span>
                  <span>{{ work.year }}</span>
                  <span v-if="work.type !== 'article'" class="pub-badge">{{ TYPE_LABELS[work.type] }}</span>
                  <span v-if="work.openAccess" class="pub-badge pub-badge-oa" title="Open access">
                    <i class="ai ai-open-access"></i> Open access
                  </span>
                  <span v-if="work.story" class="pub-badge pub-badge-story">
                    <i class="fa-solid fa-photo-film"></i> Story
                  </span>
                </p>
                <p class="pub-links">
                  <a v-if="work.doiUrl" :href="work.doiUrl" target="_blank" rel="noreferrer noopener">
                    <i :class="work.linkIcon ?? 'ai ai-doi'"></i> {{ work.linkLabel ?? (work.doi ? "DOI" : "Link") }}
                  </a>
                  <a
                    v-if="work.oaUrl && work.oaUrl !== work.url"
                    :href="work.oaUrl"
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <i class="fa-regular fa-file-pdf"></i> Full text
                  </a>
                  <a
                    v-for="link in work.links"
                    :key="link.url"
                    :href="link.url"
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <i :class="link.icon || 'fa-solid fa-link'"></i> {{ link.label }}
                  </a>
                  <span v-if="work.citations && sort === 'citations'" class="pub-citations">
                    {{ work.citations }} citations
                  </span>
                </p>
              </div>
              <i v-if="work.story" class="fas fa-chevron-down pub-chevron" aria-hidden="true"></i>
            </div>

            <div v-if="openKey === work.key" class="pub-detail">
              <StorySlider :slides="slidesOf(work)" :label="work.title" />
              <p v-if="work.story" class="pub-sources">
                First shared on
                <template v-for="(source, s) in work.story.sources" :key="source.url">
                  <template v-if="s > 0">{{ s === work.story.sources.length - 1 ? " and " : ", " }}</template>
                  <a :href="source.url" target="_blank" rel="noreferrer noopener"
                    >{{ PLATFORMS[source.platform] ?? source.platform }}</a
                  ></template
                >.
              </p>
            </div>
          </li>
        </ol>
      </div>

      <p class="pub-source">
        List built from <a href="https://openalex.org/">OpenAlex</a> and
        <a href="https://orcid.org/0000-0002-8185-1020">ORCID</a>, updated {{ updated }}.
      </p>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import AuthorList from "./AuthorList.vue";
import StorySlider from "./StorySlider.vue";
import { KINDS, TYPE_LABELS } from "../../data/research/index.js";

const props = defineProps({
  works: {
    type: Array,
    required: true,
  },
  topics: {
    type: Array,
    required: true,
  },
  updated: {
    type: String,
    default: "",
  },
});



const query = ref("");
const kind = ref("papers");
const selectedTopics = ref([]);
// Lead-author papers by default: the list opens on my own work.
const leadOnly = ref(true);
const featuredOnly = ref(false);
const storyOnly = ref(false);
const sort = ref("date");

// Called by a project card: every paper and dataset of one topic, whoever led it.
const showTopic = (id) => {
  selectedTopics.value = [id];
  kind.value = "all";
  leadOnly.value = false;
  featuredOnly.value = false;
};
defineExpose({ showTopic });

// Some highlighted papers are co-authored: show them all when the filter is turned on.
watch(featuredOnly, (on) => {
  if (on) leadOnly.value = false;
});

const toggleTopic = (id) => {
  selectedTopics.value = selectedTopics.value.includes(id)
    ? selectedTopics.value.filter((t) => t !== id)
    : [...selectedTopics.value, id];
};

const normalize = (text) =>
  (text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Every filter except the kind, so the kind buttons can show their counts.
const matchesOthers = computed(() => {
  const words = normalize(query.value).split(/\s+/).filter(Boolean);
  return props.works.filter((work) => {
    if (selectedTopics.value.length && !selectedTopics.value.some((t) => work.topics.includes(t))) return false;
    if (leadOnly.value && !work.lead) return false;
    if (featuredOnly.value && !work.featured) return false;
    if (storyOnly.value && !work.story) return false;
    if (words.length) {
      const haystack = normalize(`${work.title} ${work.authors.join(" ")} ${work.venue ?? ""} ${work.year}`);
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
});

const kindOptions = computed(() => [
  ...KINDS.map((k) => ({
    id: k.id,
    label: k.label,
    count: matchesOthers.value.filter((w) => w.kind === k.id).length,
  })),
  { id: "all", label: "All", count: matchesOthers.value.length },
]);

const filtered = computed(() => {
  const list = matchesOthers.value.filter((work) => kind.value === "all" || work.kind === kind.value);
  return sort.value === "citations"
    ? [...list].sort((a, b) => b.citations - a.citations || (b.date ?? "").localeCompare(a.date ?? ""))
    : list;
});

const groups = computed(() => {
  if (sort.value !== "date") return [{ label: "Most cited first", works: filtered.value }];
  const byYear = new Map();
  for (const work of filtered.value) {
    const label = String(work.year ?? "Undated");
    if (!byYear.has(label)) byYear.set(label, []);
    byYear.get(label).push(work);
  }
  return [...byYear].map(([label, works]) => ({ label, works }));
});

const isFiltered = computed(
  () =>
    Boolean(query.value) ||
    kind.value !== "papers" ||
    selectedTopics.value.length > 0 ||
    !leadOnly.value ||
    featuredOnly.value ||
    storyOnly.value ||
    sort.value !== "date",
);

const reset = () => {
  query.value = "";
  kind.value = "papers";
  selectedTopics.value = [];
  leadOnly.value = true;
  featuredOnly.value = false;
  storyOnly.value = false;
  sort.value = "date";
};

// Rows without a figure or project show the icon of their first topic, or of their kind.
const KIND_ICONS = { papers: "fa-regular fa-file-lines", data: "fa-solid fa-database", other: "fa-solid fa-graduation-cap" };
const placeholderIcon = (work) =>
  props.topics.find((topic) => work.topics.includes(topic.id))?.icon ?? KIND_ICONS[work.kind];

const PLATFORMS = { bluesky: "Bluesky", x: "X" };

/** Slides of an open row: one per figure or animation of the story (its post as caption), one per
 * post without a figure. Only works with a story open; the others link to the paper. */
const slidesOf = (work) =>
  (work.story?.blocks ?? []).flatMap((block) =>
    block.media.length ? block.media.map((media) => ({ media, text: block.text })) : [{ text: block.text }],
  );

// One row open at a time; it lives in the address (#<story id> or #p-<doi>) so it can be shared.
const openKey = ref(null);

// Brings an opened row to the top of the window, below the navbar and the sticky filters.
const scrollToRow = async (key) => {
  await nextTick();
  const row = document.getElementById(key);
  if (!row) return;
  const filters = document.querySelector(".pub-filters");
  const sticky = filters && getComputedStyle(filters).position === "sticky";
  const navbar = document.getElementById("mainNav");
  const covered =
    (sticky
      ? parseFloat(getComputedStyle(filters).top) + filters.offsetHeight
      : (navbar?.getBoundingClientRect().bottom ?? 0)) + 12;
  const top = row.getBoundingClientRect().top;
  if (top < covered || top > window.innerHeight * 0.5) {
    window.scrollTo({ top: window.scrollY + top - covered, behavior: "smooth" });
  }
};

const toggle = (work) => {
  openKey.value = openKey.value === work.key ? null : work.key;
  const url = openKey.value ? `#${openKey.value}` : window.location.pathname + window.location.search;
  history.replaceState(null, "", url);
  if (openKey.value) scrollToRow(openKey.value);
};

// The whole row toggles, except its links.
const toggleFromRow = (event, work) => {
  if (!work.story) return;
  if (event.target.closest("a, button, input, select")) return;
  if (window.getSelection()?.toString()) return;
  toggle(work);
};

// Opening from the address (a shared link, or a story linking another story): make sure the
// filters show that work, then open and scroll to it.
const syncFromHash = () => {
  const key = decodeURIComponent(window.location.hash.slice(1));
  const work = props.works.find((w) => w.key === key);
  if (!work?.story) return;
  if (!filtered.value.includes(work)) {
    reset();
    kind.value = "all";
    leadOnly.value = false;
  }
  openKey.value = key;
  scrollToRow(key);
};

onMounted(() => {
  syncFromHash();
  window.addEventListener("hashchange", syncFromHash);
});
onBeforeUnmount(() => window.removeEventListener("hashchange", syncFromHash));
</script>

<style scoped>
.research-publications {
  background: linear-gradient(180deg, #f8fcff 0%, #f3f8fc 100%);
}

.pub-filters {
  position: sticky;
  top: 66px;
  z-index: 5;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(6px);
  border: 1px solid #dbe6ef;
  border-radius: 0.9rem;
  padding: 0.85rem 1rem 0.7rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 0.35rem 0.9rem rgba(31, 63, 92, 0.06);
}

.pub-filters-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.6rem;
}

.pub-search {
  position: relative;
  flex: 1 1 18rem;
  margin: 0;
}

.pub-search i {
  position: absolute;
  left: 0.8rem;
  top: 50%;
  transform: translateY(-50%);
  color: #7a8794;
}

.pub-search input {
  width: 100%;
  padding: 0.5rem 0.8rem 0.5rem 2.2rem;
  border: 1px solid #cfd9e2;
  border-radius: 999px;
  font-size: 0.95rem;
}

.pub-search input:focus {
  outline: 2px solid rgba(18, 128, 107, 0.35);
  border-color: #12806b;
}

.pub-kinds {
  display: inline-flex;
  flex-wrap: wrap;
  border: 1px solid #cfd9e2;
  border-radius: 999px;
  overflow: hidden;
}

.pub-kind {
  border: 0;
  background: #fff;
  padding: 0.42rem 0.85rem;
  font-size: 0.9rem;
  color: #2c3e50;
  border-right: 1px solid #e3e9ee;
}

.pub-kind:last-child {
  border-right: 0;
}

.pub-kind.active {
  background: #12806b;
  color: #fff;
}

.pub-count {
  opacity: 0.7;
  font-size: 0.8rem;
  margin-left: 0.15rem;
}

.pub-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.pub-chip {
  border: 1px solid #cfd9e2;
  background: #fff;
  color: #2c3e50;
  border-radius: 999px;
  padding: 0.28rem 0.7rem;
  font-size: 0.85rem;
}

.pub-chip i {
  color: #12806b;
  margin-right: 0.15rem;
}

.pub-chip:hover {
  border-color: #12806b;
}

.pub-chip.active {
  background: #e3f4ef;
  border-color: #12806b;
  color: #0d5e4f;
}

.pub-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1rem;
  font-size: 0.9rem;
  color: #2c3e50;
}

.pub-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  cursor: pointer;
}

.pub-toggle input {
  accent-color: #12806b;
}

.pub-sort select {
  border: 1px solid #cfd9e2;
  border-radius: 0.5rem;
  padding: 0.2rem 0.4rem;
  font-size: 0.88rem;
  color: #2c3e50;
  background: #fff;
}

.pub-status {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.85rem;
  color: #6a7783;
}

.pub-empty {
  text-align: center;
  color: #6a7783;
  padding: 2rem 0;
}

.pub-group {
  display: grid;
  grid-template-columns: 5.5rem 1fr;
  gap: 0 1.5rem;
  margin-bottom: 1.25rem;
}

.pub-group-label {
  font-size: 1.4rem;
  color: #9aa7b3;
  padding-top: 0.9rem;
  margin: 0;
}

.pub-items {
  margin: 0;
}

.pub-item {
  position: relative;
  padding: 0.9rem 1rem;
  margin-bottom: 0.6rem;
  background: #fff;
  border: 1px solid #e1e8ee;
  border-radius: 0.75rem;
  scroll-margin-top: 6rem;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.pub-row {
  display: flex;
  gap: 1rem;
}

.pub-row.is-expandable {
  cursor: pointer;
}

.pub-chevron {
  flex: none;
  align-self: center;
  color: #9aa7b3;
  transition: transform 0.2s ease;
}

.pub-item.is-open {
  border-color: #12806b;
  box-shadow: 0 0.6rem 1.4rem rgba(18, 128, 107, 0.14);
}

.pub-item.is-open .pub-chevron {
  transform: rotate(180deg);
  color: #12806b;
}

.pub-detail {
  margin-top: 1rem;
}


.pub-sources {
  margin: 0.6rem 0 0;
  font-size: 0.85rem;
  color: #6a7783;
}

.pub-sources a {
  color: #12806b;
}

.pub-item.is-featured {
  background: #fff9ea;
  border-color: #f0d9a0;
}

/* Highlighted works: a star badge on the top-left corner of the row. */
.pub-highlight {
  position: absolute;
  top: -0.6rem;
  left: -0.6rem;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 50%;
  background: #fff;
  border: 1px solid #f0d9a0;
  box-shadow: 0 0.15rem 0.4rem rgba(0, 0, 0, 0.12);
  color: #e0a526;
  font-size: 1rem;
}

.pub-item:hover {
  border-color: #12806b;
  box-shadow: 0 0.4rem 0.9rem rgba(18, 128, 107, 0.12);
}

.pub-thumb {
  flex: none;
  width: 7.5rem;
  height: 5rem;
  object-fit: cover;
  border-radius: 0.5rem;
  border: 1px solid #e9ecef;
  background: #f4f6f8;
}

.pub-thumb.is-website {
  object-position: top left;
}

/* Species photos with the GeoLocator-DP logo in the bottom-right corner: keep the corner in view. */
.pub-thumb.is-badged {
  object-position: 80% 50%;
}

/* Logos are shown whole, on white. */
.pub-thumb.is-logo {
  object-fit: contain;
  padding: 0.35rem;
  background: #fff;
}

.pub-thumb-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.6rem;
  color: #b4c3cf;
}

.pub-body {
  min-width: 0;
  flex: 1;
}

.pub-title {
  font-family: "Lato", sans-serif;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.35;
  margin-bottom: 0.25rem;
}

.pub-title button,
.pub-title a {
  border: 0;
  padding: 0;
  background: none;
  text-align: left;
  color: #1f2d3a;
  text-decoration: none;
}

.pub-row:hover .pub-title button,
.pub-row:hover .pub-title a,
.pub-title button:focus-visible {
  color: #12806b;
}

.pub-star {
  color: #e0a526;
  font-size: 0.85em;
  margin-right: 0.2rem;
}

.pub-authors {
  font-size: 0.88rem;
  color: #5b6470;
  margin-bottom: 0.2rem;
}

.pub-meta {
  font-size: 0.88rem;
  color: #4f5d6a;
  margin-bottom: 0.35rem;
}

.pub-badge {
  display: inline-block;
  margin-left: 0.45rem;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: #eef2f5;
  color: #4f5d6a;
  font-size: 0.75rem;
  font-weight: 700;
  vertical-align: 1px;
}

.pub-badge-oa {
  background: #fff3e6;
  color: #a35a00;
}

.pub-badge-story {
  background: #e3f4ef;
  color: #0d5e4f;
}

.pub-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.9rem;
  margin: 0;
  font-size: 0.85rem;
}

.pub-links a {
  color: #12806b;
  text-decoration: none;
}

.pub-links a:hover {
  text-decoration: underline;
}

.pub-citations {
  color: #7a8794;
}

.pub-source {
  margin-top: 2rem;
  font-size: 0.85rem;
  color: #6a7783;
  text-align: center;
}

@media (max-width: 767.98px) {
  .pub-filters {
    position: static;
  }

  .pub-kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 100%;
    border-radius: 0.75rem;
  }

  .pub-kind {
    border-bottom: 1px solid #e3e9ee;
  }

  .pub-kind:nth-child(2n) {
    border-right: 0;
  }

  .pub-kind:nth-last-child(-n + 2) {
    border-bottom: 0;
  }

  /* Topic chips scroll sideways instead of taking five rows. */
  .pub-topics {
    flex-wrap: nowrap;
    overflow-x: auto;
    width: calc(100% + 2rem);
    margin: 0 -1rem;
    padding: 0 1rem 0.2rem;
    scrollbar-width: none;
  }

  .pub-chip {
    flex: none;
  }

  .pub-group {
    grid-template-columns: 1fr;
  }

  .pub-group-label {
    padding-top: 0;
    margin-bottom: 0.5rem;
  }

  .pub-thumb {
    width: 4.5rem;
    height: 4.5rem;
  }

  .pub-item {
    padding: 0.8rem;
  }
}

@media (min-width: 992px) {
  .pub-filters {
    top: 82px;
  }
}
</style>
