# raphaelnussbaumer.com

Personal website for Raphaël Nussbaumer, built with Vue 3 and Vite as three pages:

| Page | Source | Content |
| --- | --- | --- |
| `/` | `index.html` → `src/pages/HomePage.vue` | Video banner and the two doors below. Old `/#research` and `/#webapp` links redirect to the pages. |
| `/research/` | `research/index.html` → `src/pages/ResearchPage.vue` | Highlighted projects, featured papers, every publication with filters, and a full-width reader with each paper's story. |
| `/zoziologie/` | `zoziologie/index.html` → `src/pages/ZoziologiePage.vue` | Web apps for birders (`src/data/site.js`). |

```bash
npm install
npm run dev      # http://localhost:5173/
npm run build    # writes dist/
```

## Research page data

Step-by-step instructions for updating it (also used by AI agents) are in [`.claude/skills/update-research/SKILL.md`](.claude/skills/update-research/SKILL.md).

Everything lives in `src/data/research/`:

- `publications.json` is generated: never edit it by hand.
- `curation.js` holds the choices made by hand: featured papers, highlighted projects, topics, hidden works, corrections and extra links per paper, story ids, and social posts that talk about a paper without linking to it.
- `stories/<story-id>.json` holds one story per paper, imported from Bluesky or X. Its images and videos are in `public/research/stories/<story-id>/`.

### Update the publication list

```bash
npm run research:publications
```

Fetches every work linked to the ORCID from [OpenAlex](https://openalex.org/), adds ORCID works that OpenAlex does not attribute, merges duplicate datasets and links preprints to their published paper. New works then appear on the page with topics guessed from their title; set them in `overrides` in `curation.js` when the guess is wrong, and hide unwanted ones in `hidden`. Google Scholar has no API, so it is linked rather than used. Set `OPENALEX_API_KEY` to use your own OpenAlex quota.

### Import paper threads as stories

```bash
npm run research:bluesky
npm run research:x -- ~/Downloads/twitter-YYYY-MM-DD-….zip
```

A thread becomes the story of a paper when one of its posts links to the paper (DOI or journal page), or when one of its posts is listed in `storyLinks` in `curation.js`. The importers keep my own replies to my own posts, clean the text (thread counters, trailing hashtags, the paper's own link), and save resized images and re-encoded videos (`ffmpeg` is used when installed). When a paper has several threads, the one with the most media wins and the others are listed as sources.

The X importer reads the archive from *Settings → Your account → Download an archive of your data*, zipped or unzipped; add `--dry-run` to only list the threads it finds. A paper that already has a Bluesky story keeps it, and the X thread is added to its sources.

To edit a story by hand (fix a sentence, reorder blocks, add alt text to `media[].alt`), edit its JSON and set `"status": "edited"`: importers then never overwrite it, they only add new sources.

## Previews

`npm run capture:previews` takes screenshots of the apps (`src/data/site.js`) and research projects (`projects` in `src/data/research/curation.js`) into `public/assets/previews/`.

## Défilé

The deployment includes the Défilé website at `/defile/`, copied from `site/` on this repository’s `defile-site` branch. `Rafnuss/defile-website` publishes that build using a dedicated SSH deploy key; the branch calls the deployment workflow on `main`. The redirect in `public/defileViz/` preserves old links, including query parameters and fragments; deployment also copies it to lowercase `/defileviz/`.
