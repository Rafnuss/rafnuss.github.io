<template>
  <div
    class="slider"
    role="region"
    aria-roledescription="carousel"
    :aria-label="label"
    tabindex="0"
    @keydown.left.prevent="go(-1)"
    @keydown.right.prevent="go(1)"
    @touchstart.passive="onTouchStart"
    @touchend="onTouchEnd"
  >
    <div class="slider-stage">
      <div
        v-for="(slide, i) in slides"
        v-show="i === index"
        :key="i"
        class="slide"
        :class="{ 'slide-text': !slide.media }"
        role="group"
        aria-roledescription="slide"
        :aria-label="`${i + 1} of ${slides.length}`"
      >
        <template v-if="slide.media">
          <video
            v-if="slide.media.type === 'video'"
            ref="videos"
            class="slide-media"
            :data-index="i"
            :src="i === index || visited.has(i) ? slide.media.src : undefined"
            :poster="slide.media.poster || undefined"
            :aria-label="slide.media.alt || undefined"
            muted
            loop
            playsinline
            preload="none"
            @click="togglePlay"
          ></video>
          <a v-else :href="slide.media.src" target="_blank" rel="noopener" class="slide-media-link">
            <img
              class="slide-media"
              :src="i === index || visited.has(i) ? slide.media.src : undefined"
              :alt="slide.media.alt || ''"
            />
          </a>
        </template>

        <div v-if="slide.text" class="slide-caption">
          <StoryText :text="slide.text" />
        </div>
      </div>

      <template v-if="slides.length > 1">
        <button type="button" class="slider-arrow slider-prev" :disabled="index === 0" aria-label="Previous slide" @click="go(-1)">
          <i class="fas fa-chevron-left"></i>
        </button>
        <button
          type="button"
          class="slider-arrow slider-next"
          :disabled="index === slides.length - 1"
          aria-label="Next slide"
          @click="go(1)"
        >
          <i class="fas fa-chevron-right"></i>
        </button>
        <span class="slider-count">{{ index + 1 }} / {{ slides.length }}</span>
      </template>
    </div>
  </div>
</template>

<script setup>
// A photo slider: one figure or animation at a time, its caption laid over the bottom, arrows on
// the sides (and the arrow keys or a swipe). The active video plays, the others are paused.
import { nextTick, onMounted, ref, watch } from "vue";
import StoryText from "./StoryText.vue";

const props = defineProps({
  slides: {
    type: Array,
    required: true,
  },
  label: {
    type: String,
    default: "Figures",
  },
});

const index = ref(0);
// Media load when their slide is first shown, and stay loaded.
const visited = ref(new Set([0]));
const videos = ref([]);
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const go = (step) => {
  index.value = Math.min(Math.max(index.value + step, 0), props.slides.length - 1);
};

const syncVideos = async () => {
  visited.value.add(index.value);
  await nextTick();
  for (const video of videos.value) {
    if (Number(video.dataset.index) === index.value && !reducedMotion) video.play().catch(() => {});
    else video.pause();
  }
};

watch(index, syncVideos);
onMounted(syncVideos);

const togglePlay = (event) => {
  const video = event.currentTarget;
  if (video.paused) video.play().catch(() => {});
  else video.pause();
};

let touchX = null;
const onTouchStart = (event) => {
  touchX = event.touches[0].clientX;
};
const onTouchEnd = (event) => {
  if (touchX === null) return;
  const dx = event.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
};
</script>

<style scoped>
.slider {
  outline: none;
  border-radius: 0.6rem;
  overflow: hidden;
}

.slider:focus-visible {
  box-shadow: 0 0 0 3px rgba(18, 128, 107, 0.4);
}

.slider-stage {
  position: relative;
  height: clamp(18rem, 62vh, 34rem);
  background: #0f1c20;
}

.slide {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.slide-media-link {
  display: contents;
}

.slide-media {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
}

video.slide-media {
  cursor: pointer;
}

/* The caption sits on the bottom of the figure, over a dark band. */
.slide-caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 45%;
  overflow-y: auto;
  padding: 2.2rem 4rem 1rem;
  color: #fff;
  font-size: 0.98rem;
  line-height: 1.5;
  background: linear-gradient(180deg, rgba(8, 18, 20, 0) 0%, rgba(8, 18, 20, 0.78) 32%, rgba(8, 18, 20, 0.88) 100%);
}

.slide-caption :deep(a) {
  color: #9fe8d4;
}

/* A post without a figure: its text fills the slide. */
.slide-text .slide-caption {
  position: static;
  max-height: 100%;
  background: none;
  padding: 2rem 4.5rem;
  font-size: 1.15rem;
  max-width: 46rem;
}

.slider-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 50%;
  border: 0;
  background: rgba(255, 255, 255, 0.88);
  color: #1f2d3a;
  box-shadow: 0 0.2rem 0.6rem rgba(0, 0, 0, 0.3);
  transition: opacity 0.15s ease;
}

.slider-arrow:hover {
  background: #fff;
}

.slider-arrow:disabled {
  opacity: 0;
  pointer-events: none;
}

.slider-prev {
  left: 0.75rem;
}

.slider-next {
  right: 0.75rem;
}

.slider-count {
  position: absolute;
  top: 0.6rem;
  right: 0.75rem;
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  background: rgba(8, 18, 20, 0.6);
  color: #fff;
  font-size: 0.78rem;
}

/* Phones: no room to lay the caption over the figure, so it goes under it. */
@media (max-width: 767.98px) {
  .slider-stage {
    height: auto;
    min-height: 16rem;
  }

  .slide {
    position: relative;
    min-height: 16rem;
    flex-direction: column;
    justify-content: center;
  }

  .slide-media {
    max-height: 60vh;
  }

  .slide-caption,
  .slide-text .slide-caption {
    position: static;
    max-height: none;
    background: none;
    padding: 0.8rem 1rem 1rem;
    font-size: 0.92rem;
  }

  .slide-text .slide-caption {
    padding: 1.5rem 3rem;
    font-size: 1rem;
  }

  .slider-arrow {
    top: 8rem;
  }

  .slider-arrow {
    width: 2.1rem;
    height: 2.1rem;
  }

  .slider-prev {
    left: 0.4rem;
  }

  .slider-next {
    right: 0.4rem;
  }
}
</style>
