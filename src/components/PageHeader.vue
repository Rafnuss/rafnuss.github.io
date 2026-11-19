<template>
  <header class="page-header text-white" :style="{ '--header-image': `url(${image})`, '--header-position': position }">
    <div class="container page-header-content">
      <p v-if="eyebrow" class="page-header-eyebrow">{{ eyebrow }}</p>
      <h1 class="page-header-title">{{ title }}</h1>
      <div class="page-header-body">
        <slot />
      </div>
    </div>
  </header>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true,
  },
  eyebrow: {
    type: String,
    default: "",
  },
  /** Background photo, and its CSS background-position (what stays in view in the wide band). */
  image: {
    type: String,
    default: "/banner-poster.jpg",
  },
  position: {
    type: String,
    default: "center 40%",
  },
});
</script>

<style scoped>
.page-header {
  position: relative;
  background-color: #0e3b35;
  background-image:
    linear-gradient(100deg, rgba(8, 22, 20, 0.9) 0%, rgba(8, 22, 20, 0.72) 55%, rgba(8, 22, 20, 0.45) 100%),
    var(--header-image);
  background-position: var(--header-position);
  background-size: cover;
  padding-top: calc(4.5rem + 74px);
  padding-bottom: 3.5rem;
}

.page-header-content {
  max-width: 1140px;
}

.page-header-eyebrow {
  font-family: "Montserrat", sans-serif;
  font-size: 0.8rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #9fe0cf;
  margin-bottom: 0.5rem;
}

.page-header-title {
  font-size: clamp(2.2rem, 5vw, 3.4rem);
  text-transform: uppercase;
  margin-bottom: 1rem;
}

.page-header-body {
  max-width: 46rem;
  font-size: 1.15rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.9);
}

.page-header-body :deep(a:not(.btn)) {
  color: #9fe0cf;
}

@media (min-width: 992px) {
  .page-header {
    padding-top: calc(5rem + 104px);
    padding-bottom: 4.5rem;
  }
}
</style>
