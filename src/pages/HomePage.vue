<template>
  <SiteLayout fullscreen>
    <!-- One screen: the video fills the window, the two doors sit on it, contacts at the bottom. -->
    <main class="home">
      <video
        class="home-video"
        autoplay
        muted
        loop
        playsinline
        preload="metadata"
        poster="/banner-poster.jpg"
        aria-hidden="true"
      >
        <source src="/banner-hero.mp4" type="video/mp4" />
      </video>
      <div class="home-overlay" aria-hidden="true"></div>

      <div class="home-content container">
        <div class="home-intro">
          <img class="home-avatar" src="/assets/logo_w.svg" alt="Raphaël Nussbaumer logo" />
          <h1 class="home-heading">{{ siteContent.mastheadHeading || siteContent.brandName }}</h1>
          <p class="home-tagline">{{ siteContent.mastheadTagline }}</p>
        </div>

        <nav class="home-doors" aria-label="Sections">
          <a v-for="section in siteContent.sections" :key="section.id" :href="section.href" class="door">
            <div class="door-body">
              <h2 class="door-title">{{ section.title }}</h2>
              <p class="door-text">{{ section.text }}</p>
              <span class="door-cta">{{ section.cta }} <i class="fas fa-arrow-right ms-1"></i></span>
            </div>
          </a>
        </nav>
      </div>

      <footer class="home-footer">
        <div class="home-contacts">
          <a
            v-for="link in contactLinks"
            :key="link.label"
            :href="link.url"
            :aria-label="link.label"
            :title="link.label"
            class="home-contact"
          >
            <i v-if="link.icon" :class="link.icon"></i>
            <span
              v-else
              class="home-contact-image"
              :style="{ '--icon-url': `url(${link.image})` }"
              aria-hidden="true"
            ></span>
          </a>
        </div>
        <p class="home-credit">
          © {{ siteContent.copyright.owner }} · Video:
          <a href="https://ebird.org/checklist/S280752210" target="_blank" rel="noreferrer noopener"
            >Red Knot at Snettisham, UK</a
          >
        </p>
      </footer>
    </main>
  </SiteLayout>
</template>

<script setup>
import SiteLayout from "../components/SiteLayout.vue";
import { siteContent } from "../data/site";

// Email first, then the other profiles, without the academic ones (on the research page) and X.
const HIDDEN_CONTACTS = ["ORCID", "Google Scholar", "Twitter"];
const contactLinks = siteContent.footer.columns
  .flatMap((column) => column.links)
  .filter((link) => !HIDDEN_CONTACTS.includes(link.label))
  .sort((a, b) => (b.url.startsWith("mailto:") ? 1 : 0) - (a.url.startsWith("mailto:") ? 1 : 0));

// Links to the old one-page sections now lead to their own pages.
const legacyAnchors = { "#research": "/research/", "#webapp": "/zoziologie/" };
if (legacyAnchors[window.location.hash]) {
  window.location.replace(legacyAnchors[window.location.hash]);
}
</script>

<style scoped>
.home {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  color: #fff;
  background: #0e3b35 url("/banner-poster.jpg") center / cover;
  padding-top: 74px;
}

.home-video {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.home-overlay {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(8, 22, 20, 0.35) 0%, rgba(8, 22, 20, 0.5) 50%, rgba(8, 22, 20, 0.8) 100%);
}

.home-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(1.5rem, 4vh, 3rem);
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
}

.home-intro {
  text-align: center;
}

.home-avatar {
  width: clamp(4.5rem, 10vh, 7rem);
  margin-bottom: clamp(0.8rem, 2.5vh, 1.6rem);
}

.home-heading {
  font-size: clamp(2rem, 5vh, 3rem);
  margin-bottom: 0.5rem;
  text-transform: uppercase;
}

.home-tagline {
  font-size: clamp(1rem, 2.2vh, 1.25rem);
  font-weight: 300;
  margin: 0;
}

.home-doors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
  width: 100%;
  max-width: 62rem;
}

.door {
  display: flex;
  flex-direction: column;
  color: #fff;
  text-decoration: none;
  background: rgba(10, 30, 27, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 0.9rem;
  overflow: hidden;
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  box-shadow: 0 0.8rem 2rem rgba(0, 0, 0, 0.25);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.door:hover,
.door:focus-visible {
  color: #fff;
  transform: translateY(-4px);
  border-color: #6fd3b8;
  background: rgba(10, 30, 27, 0.5);
}


.door-body {
  padding: 1rem 1.25rem 1.1rem;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.door-title {
  font-size: 1.5rem;
  text-transform: uppercase;
  margin-bottom: 0.4rem;
}

.door-text {
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.98rem;
  line-height: 1.45;
  flex: 1;
  margin-bottom: 0.6rem;
}

.door-cta {
  font-family: "Montserrat", sans-serif;
  font-weight: 700;
  color: #9fe8d4;
}

.home-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 1rem;
  padding: 0.6rem 1.25rem 0.8rem;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.75);
}

.home-contacts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.home-contact {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: #fff;
  font-size: 0.95rem;
  text-decoration: none;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.home-contact:hover,
.home-contact:focus-visible {
  background: #fff;
  color: #1a252f;
}

.home-contact-image {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  background-color: currentColor;
  -webkit-mask: var(--icon-url) center / contain no-repeat;
  mask: var(--icon-url) center / contain no-repeat;
}

.home-credit {
  margin: 0;
}

.home-credit a {
  color: #c9f3e8;
}

@media (min-width: 992px) {
  .home {
    padding-top: 104px;
  }
}

/* Phones: the doors stack and the navbar keeps only the name, so the page fits one screen. */
@media (max-width: 767.98px) {
  .home-doors {
    grid-template-columns: 1fr;
    gap: 0.8rem;
  }


  .door-body {
    padding: 0.85rem 1rem;
  }

  .door-title {
    font-size: 1.2rem;
  }

  .door-text {
    font-size: 0.9rem;
  }

  .home-content {
    gap: 1.2rem;
    padding-top: 1rem;
    padding-bottom: 0.5rem;
  }

  .home-heading {
    font-size: 1.8rem;
  }

  .home-tagline {
    font-size: 0.95rem;
  }

  .home-footer {
    justify-content: center;
    text-align: center;
    padding: 0.4rem 0.75rem 0.6rem;
  }

  .home-contact {
    width: 1.9rem;
    height: 1.9rem;
    font-size: 0.85rem;
  }

  .home-credit {
    display: none;
  }
}


@media (prefers-reduced-motion: reduce) {
  .home-video {
    display: none;
  }
}
</style>

<style>
/* The navbar floats on the video on the home page. */
body:has(.home) #mainNav {
  background: linear-gradient(180deg, rgba(8, 22, 20, 0.55), rgba(8, 22, 20, 0)) !important;
  box-shadow: none;
}
@media (max-width: 991.98px) {
  /* The two doors are the menu: no navbar toggle on the home page. */
  body:has(.home) #mainNav .navbar-toggler,
  body:has(.home) #mainNav .navbar-collapse {
    display: none !important;
  }
}
</style>
