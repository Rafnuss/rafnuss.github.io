---
name: update-research
description: Update the research page of raphaelnussbaumer.com (publication list, featured papers, projects, topics, thumbnails, links and paper stories from Bluesky/X). Use when Raphaël asks to refresh publications, add a new paper, set a paper's image or links, feature or hide a work, or import new paper threads.
---

# Updating the research page

Only act when Raphaël asks. Show him what you changed and what you need from him; never commit or
push unless he says so.

## Where things live

| File | What | Edit by hand? |
|---|---|---|
| `src/data/research/publications.json` | Every work, generated from ORCID + OpenAlex | **Never**: regenerate it |
| `src/data/research/curation.js` | All hand-made choices, keyed by work id | Yes |
| `src/data/research/talks.js` | Talks and posters (not in ORCID/OpenAlex) | Yes |
| `src/data/research/stories/<story-id>.json` | One story per paper (Bluesky/X thread) | Only to fix text; then set `"status": "edited"` |
| `public/research/stories/<story-id>/` | Story images and videos | Written by the importers |
| `public/research/images/` | Thumbnails added by hand (`overrides[id].image`) | Yes |
| `src/data/research/index.js` | Merges all of the above for the page | Only to change behaviour |
| `src/components/research/PublicationList.vue` | The list, its filters and `#<story-id>` links | Only to change behaviour |
| `scripts/research/` | Fetcher and importers (`npm run research:*`) | Only to fix them |

The list is on `/research/` (`research/index.html` → `src/pages/ResearchPage.vue`).

## New paper: the short path

When Raphaël says "I have a new paper":

1. Step 1 (refresh), and copy the old `publications.json` to the scratchpad first so you can diff
   it by id (`git diff` of a 3,000-line JSON is hard to read).
2. Step 2 for the paper **and** for everything else that came in with the refresh (its preprint,
   supplement, data package, talk slides, new releases, moved ids).
3. Set `overrides[id].story` **before** importing, so the story gets its short id at once (the
   importer otherwise names it after the title, e.g. `standardised-multi-sensor-geolocator-data-2026`).
4. Step 3 (`npm run research:bluesky`, and X if he posted there), then edit the story.
5. Step 4 (build and check), then report with the open ❓ questions (usually: highlight it?).

A **work id** is the lower-case DOI (`10.1111/2041-210x.14043`), or the OpenAlex id (`W3187238908`)
for the few works without a DOI. Look ids up in `publications.json`.

## 1. Refresh the publication list

```bash
npm run research:publications
```

Then diff `publications.json` (`git diff --stat` and list the works whose `id` is new) and report:
new works, removed works, and works whose title or venue changed. For every new work, go through
the checklist in step 2. Citation counts and open-access links update on their own.

Look for these too:

- **Moved ids.** A "removed" work and a "new" one with the same title are the same record under a
  new DOI (e.g. a Dakatcha checklist that moved from GBIF `10.15468/…` to Catalogue of Life
  `10.48580/…`). Move its keys in `curation.js` (`merged`, `overrides`, `code`, `logos`…) to the new id.
- **Changed titles.** A new release of a concept DOI changes its title (`v2019.3` → `v2026.0`):
  update any `overrides[id].title` that names a version.
- **Talks reaching ORCID.** A ResearchGate talk that is already in `talks.js` can show up in
  `publications.json` with the same id: `index.js` drops it there, so `talks.js` wins. Nothing to do.
- **Talk slides on Zenodo** come in as `preprint` or `other`: set `overrides[id].type = "talk"` and
  the `venue` (meeting, place). They stay on their own row.

## 2. Checklist for each new or changed work

Decide each item; ask Raphaël when it is a matter of taste (marked ❓).

1. **Is it really his, and worth listing?** OpenAlex sometimes attributes wrong works, and some
   deposits are personal archives. If not, add the id to `hidden` with a comment
   (or a pattern to `hiddenTitles` for recurring releases). ❓ when unsure.
2. **Type and venue.** Check `type` (article, preprint, chapter, dataset, software, thesis,
   conference, other) and `venue`. Fix in `overrides[id]` (`type`, `venue`, `title`).
   **No preprint once published.** A preprint of a published paper is never shown, neither as a row
   nor as a `Preprint` link on the paper. The fetcher drops it when titles are close (`preprintOf`);
   if it still shows as its own entry, add its id to `hidden`. List a preprint only while the paper
   is unpublished.
   OpenAlex often types journal data papers as `other` (e.g. *Scientific Data*): set `type: "article"`.
   Check that the "Full text" link (`oaUrl`) opens the paper: OpenAlex sometimes gives a reference-list
   PDF (`…_reference.pdf`); set `overrides[id].oaUrl = null` when the DOI already opens the open article.
   A "Supplementary material for <paper>" deposit goes into `merged` (item 7).
3. **Topics.** Guessed from the title by the `topics` patterns. Check the guess; set
   `overrides[id].topics = [...]` when it is wrong or empty, or widen a topic `pattern` when a whole
   family of titles is missed. A new topic needs `id`, `label`, a Font Awesome `icon` and `pattern`.
4. **Project.** There is one project per main topic (`projects`: GeoPressure → geolocation ("Tracking"),
   Bird Migration Map → radar ("Radars"), Kenya Bird Trends → citizen-science ("Citizen Science")). A card takes its name and
   icon from its topic and its button lists all works of that topic, so topics (step 3) are what
   matter. Add the work's id to a project's `publications` only when the project's screenshot is
   a fitting thumbnail for it (step 6); data packages are caught by `match`. A new project needs
   `id`, `topic`, `site` (website name), `url`, `image` (a 2:1 picture that shows the science, not a website
   screenshot, in `public/research/projects/`; keep the subject in the middle 75% of the width, since the 16:9 card and the 3:2 list thumbnails crop the sides) with `imageAlt` (and `imageCredit` for a licensed photo), `description` and optional `links`. ❓ Ask before adding one.
5. **Highlight.** ❓ Ask whether to star it (`featured`). Highlighted works get a star badge and
   a tinted row, and show under the "Highlight" filter; keep the list short (about 4–8).
6. **Thumbnail.** Every row shows an image, chosen in this order:
   `overrides[id].image` → the story's first figure → the screenshot of the work's project → a
   topic icon. For a paper with none of these, add a figure:
   - take the graphical abstract or the key figure, from the open-access version only
     (`oaUrl`, journal page of an OA paper, bioRxiv, Zenodo); do not take figures from paywalled
     PDFs;
   - save it as `public/research/images/<story-id or short-slug>.jpg`, about 800 px wide
     (`ffmpeg -i in.png -vf "scale='min(800,iw)':-2" -q:v 3 out.jpg`);
   - strip photo metadata (GPS!) with `ffmpeg -i in.jpg -map_metadata -1 -q:v 3 out.jpg`;
   - set `overrides[id].image = "/research/images/<file>.jpg"` and a short `imageAlt`; add
     `imageCredit` (shown on hover) when the licence requires attribution, e.g. a Wikimedia
     Commons photo ("Photo: <author>, CC BY 4.0, via Wikimedia Commons") or a Mapbox basemap;
   - a CC-licensed photo of the paper's species is a fine stand-in when no figure is open;
   - a "Data and code for: <paper>" deposit takes its paper's thumbnail on its own;
   - software and Zenodo releases of a GitHub repository show the repository's logo, whole (not
     cropped): add it to `logos` in `curation.js` (by `ids` or a title `match`), saved in
     `public/research/images/logos/` as a PNG of about 360 px;
   ❓ Show Raphaël the chosen figure when there are several candidates.
7. **One row per project.** If the new work is another record of something already listed (the
   Zenodo deposit, GBIF dataset, GeoLocator Data Package, Catalogue of Life entry, conference
   abstract or code archive of a paper), add it to `merged` in `curation.js`
   (`"<its id>": { into: "<main row id>", label: "Data package" }`): it becomes a button on the
   main row instead of its own line. "Data and code for: <paper>" deposits merge on their own.
   Talks stay on their own rows.
8. **Code.** If the work has a GitHub repository (look in `Rafnuss`, `GeoPressure`,
   `birdmigrationmap`, `A-Rocha-Kenya`, `Rafnuss-PhD`; repo READMEs usually cite the paper's DOI),
   add it to `code` in `curation.js` (a URL, or `{ url, label }`): it becomes a "Code" button. The Zenodo "Data and code for:"
   deposit is still linked as "Data & code" next to it.
9. **Links.** `overrides[id].links = [{ label, url, icon }]` for a package, manual, website, video,
   data. Use Font Awesome classes: `fa-brands fa-github`, `fa-solid fa-book`, `fa-solid fa-globe`,
   `fa-brands fa-youtube`, `fa-solid fa-database`. Not needed for: the DOI, the open-access PDF,
   a Zenodo "Data and code for: <title>" deposit (linked automatically). Never add a
   `Preprint` link to a published paper.
10. **Story id.** Give papers that have (or will have) a story a readable id:
   `overrides[id].story = "<short-slug>-<year>"`. It is the address of the paper on the page
   (`/research/#<story-id>`), so never change it once published.

## Talks and posters

Talks are not in ORCID or OpenAlex, so they are listed by hand in `talks.js` and shown under
"Theses & talks". Sources: the Presentation and Poster items on ResearchGate
(`https://www.researchgate.net/profile/Raphael-Nussbaumer-2/publications`, open it in Chrome: it
blocks scripts and curl) and the YouTube channel `@RaphaëlNussbaumer`. Each entry has `id` (the
lower-case ResearchGate DOI `10.13140/rg…` when there is one, else `rg-<publication number>`),
`type` (`talk` or `poster`), `title`, `authors`, `date` (`YYYY-MM`), `venue`, `topics`, `doi` or
`slides` (ResearchGate record), `video` (YouTube; the title then opens the video) and `image`.
For the thumbnail use the video's title frame (`https://i.ytimg.com/vi/<id>/maxresdefault.jpg`,
saved to `public/research/images/talks/`) or a figure of the matching paper or story that is not
already a thumbnail. ResearchGate slide files cannot be fetched without a download in Chrome.

## 3. Import paper threads (stories)

```bash
npm run research:bluesky
npm run research:x -- <path to X archive zip or folder> [--dry-run]
```

- A thread becomes a paper's story when one of its posts links the DOI or journal page. When it
  does not, add the post URL to `storyLinks` (`https://x.com/rafnuss/status/<id>` or
  `https://bsky.app/profile/rafnuss.bsky.social/post/<id>`) → work id, and re-run.
- Re-running is safe: stories marked `"status": "edited"` are never overwritten, and a second
  platform's thread only adds a source. Stories still `"imported"` are rewritten from scratch
  (sources from the other platform are kept) and their media re-encoded: after an import,
  `git checkout --` the files of stories you did not mean to touch, so the diff holds only the new one.
- After an import, read each new story JSON: fix leftover thread markers, mentions or broken
  sentences, add `alt` text to `media[]` (describe the figure), then set `"status": "edited"`.
  Drop posts that are only lists of @-mentions (thanks to co-authors) and keep one thanks line.
  Fix the label of `links[]` taken from a URL (`GeoLocatorExplorer` → `GeoLocator Explorer`).
- To rename a story that is not published yet: set `overrides[id].story`, rename
  `stories/<old>.json` and `public/research/stories/<old>/`, and replace `<old>` inside the JSON.
- The story's first figure is the row thumbnail, and a video poster is cropped to fit it. If the
  crop cuts through text (e.g. a title in the frame), crop the useful part yourself
  (`ffmpeg -i poster.jpg -vf "crop=w:h:x:y" -map_metadata -1 -q:v 3 public/research/images/<slug>.jpg`)
  and set it as `overrides[id].image`.
- Videos and images are resized with `ffmpeg`; check `public/research/stories/` stays small
  (a few MB per story). Video posters are taken a third of the way in; look at them and re-take
  one (`writePoster` in `scripts/research/lib.mjs`, or `ffmpeg -ss <s>`) when it is blank.
- Story text links: `[label](https://…)` opens in a new tab; `[label](/research/#<story-id>)`
  opens that paper's row in the list (use it instead of linking an older X/Bluesky thread).

### X without the archive

The X archive download is slow and sometimes never arrives. Instead:

1. In Chrome (Raphaël is signed in to X), open each thread (`https://x.com/rafnuss/status/<id>`)
   and collect the ids of his own posts in it. X loads the thread as a `TweetDetail` GraphQL
   response: hook `XMLHttpRequest`/`fetch` in the page, move to the next thread with
   `history.pushState` + a `popstate` event (a full reload is served from cache, so the first
   thread opened needs another visit), and keep posts whose author is `rafnuss` and whose
   `conversation_id_str` is the thread's. To find threads, search
   `from:rafnuss (paper OR doi OR published OR preprint)` the same way (`SearchTimeline`).
   Only return the ids from the page: the browser tool cuts results after about 1,000 characters.
2. Write them as `{ "<first post id>": ["<id>", …] }` in a scratch `threads.json`, then:

```bash
npm run research:x-posts -- threads.json <scratch folder>
npm run research:x -- <scratch folder> --dry-run
```

`x-posts-to-archive.mjs` fetches each post and its media from X's public embed endpoint (no login)
and writes an archive-shaped folder; the importer then works as with a real archive. Replies to
other people ("Thanks!") are left out by the importer. Threads that never link the paper need
their first post in `storyLinks`.

## 4. Check before handing back

```bash
npm run build
```

Then open `/research/` (dev server: `.claude/launch.json`, config `site-dev`) and check.
The list opens on **Papers** with **Lead author** ticked: choose **All** and untick **Lead author**
before counting rows, or co-authored works, data and talks will look missing. Check that each new
work shows once (no duplicate from a talk or a merged record), that the new works appear with the right type, topics, thumbnail and links; highlighted rows have their star; each new story opens from its row and from `/research/#<story-id>`. Report what you
changed, what you skipped and every ❓ question that is still open.
