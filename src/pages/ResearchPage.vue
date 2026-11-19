<template>
  <SiteLayout>
    <div class="research-page">
      <PageHeader :title="siteContent.research.title" eyebrow="Bird migration science" image="/assets/hero-research.jpg" position="center 46%">
        <p>
          As a researcher at the
          <a :href="siteContent.research.instituteUrl">{{ siteContent.research.instituteLabel }}</a>, I
          develop methods, open-source tools and open data to study bird migration, from weather radars
          to multi-sensor geolocators.
        </p>
        <div class="research-profiles">
          <a
            v-for="link in profileLinks"
            :key="link.label"
            :href="link.url"
            class="btn btn-outline-light btn-sm"
          >
            <i :class="link.icon" class="me-1"></i> {{ link.label }}
          </a>
        </div>
      </PageHeader>

      <ProjectHighlights :projects="projects" @filter-topic="filterTopic" />

      <PublicationList
        ref="publicationList"
        :works="works"
        :topics="topics"
        :updated="stats.updated"
      />
    </div>
  </SiteLayout>
</template>

<script setup>
import { nextTick, ref } from "vue";
import PageHeader from "../components/PageHeader.vue";
import SiteLayout from "../components/SiteLayout.vue";
import ProjectHighlights from "../components/research/ProjectHighlights.vue";
import PublicationList from "../components/research/PublicationList.vue";
import { projects, stats, topics, works } from "../data/research/index.js";
import { siteContent } from "../data/site";

const profileLinks = siteContent.footer.columns.find((column) => column.title === "Research")?.links ?? [];

const publicationList = ref(null);

// A project card shows every work of its topic.
const filterTopic = async (topicId) => {
  publicationList.value?.showTopic(topicId);
  await nextTick();
  document.getElementById("publications")?.scrollIntoView({ behavior: "smooth", block: "start" });
};
</script>

<style>
.research-page .section-title {
  font-size: clamp(1.7rem, 3vw, 2.3rem);
  text-transform: uppercase;
  color: #2c3e50;
  margin-bottom: 0.4rem;
}

.research-page .section-intro {
  color: #5b6470;
  font-size: 1.05rem;
  max-width: 48rem;
  margin-bottom: 2rem;
}

.research-page .page-section {
  padding: 4.5rem 0;
  scroll-margin-top: 4rem;
}

.research-profiles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 767.98px) {
  .research-page .page-section {
    padding: 3rem 0;
  }
}
</style>
