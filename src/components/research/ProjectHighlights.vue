<template>
  <section id="projects" class="page-section research-projects">
    <div class="container">
      <h2 class="section-title mb-4">Projects</h2>

      <div class="row g-4">
        <div v-for="project in projects" :key="project.id" class="col-md-6 col-xl-4">
          <article class="project-card h-100">
            <a :href="project.url" class="project-image-link" :aria-label="`Open ${project.site}`">
              <img :src="project.image" :alt="project.imageAlt ?? `${project.site} website`" class="project-image" :title="project.imageCredit" loading="lazy" />
              <span class="project-visit">Visit website <i class="fas fa-arrow-up-right-from-square ms-1"></i></span>
            </a>
            <div class="project-body">
              <h3 class="project-title">
                <i :class="project.icon" class="project-icon" aria-hidden="true"></i>
                {{ project.title }}
              </h3>
              <p class="project-description">{{ project.description }}</p>

              <button type="button" class="btn btn-link project-all p-0" @click="emit('filter-topic', project.topic)">
                {{ project.count }} publications and datasets
                <i class="fas fa-arrow-down ms-1"></i>
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  projects: {
    type: Array,
    required: true,
  },
});

const emit = defineEmits(["filter-topic"]);
</script>

<style scoped>
.research-projects {
  background-color: #f3faf8;
}

.project-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #dbe6ef;
  border-radius: 0.9rem;
  overflow: hidden;
  box-shadow: 0 0.35rem 0.9rem rgba(44, 62, 80, 0.08);
}

.project-image-link {
  position: relative;
  display: block;
  overflow: hidden;
  border-bottom: 1px solid #e9ecef;
}

.project-image {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.project-visit {
  position: absolute;
  right: 0.75rem;
  bottom: 0.75rem;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  background: rgba(18, 128, 107, 0.92);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
  opacity: 0;
  transform: translateY(4px);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.project-image-link:hover .project-image,
.project-image-link:focus-visible .project-image {
  transform: scale(1.02);
}

.project-image-link:hover .project-visit,
.project-image-link:focus-visible .project-visit {
  opacity: 1;
  transform: none;
}

.project-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 0.85rem 1.1rem 1rem;
}

.project-title {
  font-size: 1.1rem;
  color: #2c3e50;
  margin-bottom: 0.4rem;
}

.project-description {
  color: #5b6470;
  font-size: 0.88rem;
  line-height: 1.45;
  margin-bottom: 0.7rem;
}

.project-icon {
  color: #12806b;
  margin-right: 0.3rem;
}

.project-all {
  margin-top: auto;
  align-self: flex-start;
  font-weight: 700;
  text-decoration: none;
  font-size: 0.85rem;
}
</style>
