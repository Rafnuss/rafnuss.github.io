<template>
  <SiteLayout>
    <PageHeader :title="siteContent.webapps.title" eyebrow="Web apps for birders" image="/assets/hero-zoziologie.jpg" position="center 62%">
      <p class="mb-3">{{ siteContent.webapps.intro }}</p>
      <a class="btn btn-outline-light btn-sm" :href="siteContent.webapps.githubUrl">
        <i class="fab fa-github me-1"></i> Zoziologie on GitHub
      </a>
    </PageHeader>
    <WebappsSection
      :webapps="siteContent.webapps"
      :apps-by-id="siteContent.appsById"
      :featured-app-ids="siteContent.featuredAppIds"
      :reviewer-app-ids="siteContent.reviewerAppIds"
      :all-apps-extra-ids="siteContent.allAppsExtraIds"
      :show-heading="false"
    />
  </SiteLayout>
</template>

<script setup>
import PageHeader from "../components/PageHeader.vue";
import SiteLayout from "../components/SiteLayout.vue";
import WebappsSection from "../components/WebappsSection.vue";
import { siteContent } from "../data/site";
</script>
