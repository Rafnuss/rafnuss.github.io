<template>
  <NavbarSection
    :brand-name="siteContent.brandName"
    :nav-items="siteContent.navItems"
    :is-navbar-shrunk="isNavbarShrunk"
    @nav-link-click="collapseResponsiveNav"
  />

  <slot />

  <template v-if="!fullscreen">
  <FooterSection :footer="siteContent.footer" />

  <div class="copyright py-4 text-center text-white">
    <div class="container">
      <small>
        Copyright © {{ siteContent.copyright.owner }} {{ siteContent.copyright.year }}. Adapted from
        <a :href="siteContent.copyright.sourceUrl" target="_blank" rel="noreferrer noopener">
          {{ siteContent.copyright.sourceLabel }}
        </a>
      </small>
    </div>
  </div>
  </template>

  <div v-show="showScrollToTop && !fullscreen" class="scroll-to-top d-lg-none position-fixed">
    <a class="d-block text-center text-white rounded" href="#page-top" aria-label="Back to top"
      ><i class="fas fa-chevron-up"></i
    ></a>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import "bootstrap";
import FooterSection from "./FooterSection.vue";
import NavbarSection from "./NavbarSection.vue";
import { siteContent } from "../data/site";

// Full-screen pages (home) draw their own compact footer.
defineProps({
  fullscreen: {
    type: Boolean,
    default: false,
  },
});

const isNavbarShrunk = ref(false);
const showScrollToTop = ref(false);

const updateScrollState = () => {
  isNavbarShrunk.value = window.scrollY !== 0;
  showScrollToTop.value = window.scrollY > 100;
};

const collapseResponsiveNav = () => {
  const navbarToggler = document.body.querySelector(".navbar-toggler");
  if (navbarToggler && window.getComputedStyle(navbarToggler).display !== "none") {
    navbarToggler.click();
  }
};

onMounted(() => {
  updateScrollState();
  document.addEventListener("scroll", updateScrollState, { passive: true });
});

onBeforeUnmount(() => {
  document.removeEventListener("scroll", updateScrollState);
});
</script>
