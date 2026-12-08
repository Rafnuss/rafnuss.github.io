// Everything the research page shows: publications.json (generated), curation.js (hand-made
// choices) and the stories imported from Bluesky and X, merged into one list of works.
import data from "./publications.json";
import { code, featured, hidden, hiddenTitles, logos, merged, overrides, projects as projectDefs, topics } from "./curation.js";
import { talks } from "./talks.js";

const storyFiles = import.meta.glob("./stories/*.json", { eager: true, import: "default" });
const storiesByWork = new Map(Object.values(storyFiles).map((story) => [story.doi, story]));

export const KINDS = [
  { id: "papers", label: "Papers", types: ["article", "preprint", "chapter"] },
  { id: "data", label: "Data & code", types: ["dataset", "software"] },
  { id: "other", label: "Theses & talks", types: ["thesis", "talk", "poster", "conference", "other"] },
];
const kindOf = (type) => KINDS.find((kind) => kind.types.includes(type))?.id ?? "other";

export const TYPE_LABELS = {
  article: "Article",
  preprint: "Preprint",
  chapter: "Chapter",
  dataset: "Dataset",
  software: "Software",
  thesis: "Thesis",
  talk: "Talk",
  poster: "Poster",
  conference: "Conference",
  other: "Other",
};

const hiddenIds = new Set(hidden);
const isHidden = (work) => hiddenIds.has(work.id) || hiddenTitles.some((pattern) => pattern.test(work.title));

// Address of a paper in the reader (#key): its story id, also before the story is imported, so
// links stay the same once it is.
const keyOf = (work, story) =>
  story?.id ??
  overrides[work.id]?.story ??
  `p-${work.id.replace(/^10\./, "").replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, "")}`;

function topicsOf(work) {
  const text = `${work.title} ${work.venue ?? ""}`;
  return topics.filter((topic) => topic.pattern.test(text)).map((topic) => topic.id);
}

// "Data and code for: <title>" deposits are attached to the paper they belong to.
const DATA_FOR = /^data (?:and|&) code(?: for)?\s*:\s*/i;
const normalTitle = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Projects a work belongs to, from curation.js (listed ids and title patterns).
const projectsOf = (work) =>
  projectDefs.filter((project) => project.publications.includes(work.id) || project.match?.test(work.title));

// Talks and posters (talks.js) in the shape of publications.json.
const talkWorks = talks.map((talk) => {
  const links = [...(talk.links ?? [])];
  if (talk.video) links.push({ label: "Video", url: talk.video, icon: "fa-brands fa-youtube" });
  // The record with the slides is the main button; the DOI comes second.
  if (talk.slides && talk.doi) links.push({ label: "DOI", url: `https://doi.org/${talk.doi}`, icon: "ai ai-doi" });
  return {
    doi: null,
    openAccess: false,
    citations: 0,
    position: talk.authors.indexOf("Raphaël Nussbaumer") + 1,
    year: Number(talk.date.slice(0, 4)),
    url: talk.slides ?? null,
    // The ResearchGate record (or its DOI) is where the slides are.
    linkLabel: talk.type !== "poster" ? "Slides" : talk.doi ? "Poster" : "Abstract",
    linkIcon: talk.type === "poster" ? "fa-regular fa-file-lines" : "fa-solid fa-person-chalkboard",
    ...talk,
    doi: talk.slides ? null : (talk.doi ?? null),
    links,
    // The title opens the recording when there is one.
    mainUrl: talk.video,
  };
});

function buildWorks() {
  // A talk can also reach ORCID/OpenAlex (its ResearchGate DOI): the talks.js entry wins.
  const talkIds = new Set(talkWorks.map((talk) => talk.id));
  const all = [...data.works.filter((work) => !talkIds.has(work.id)), ...talkWorks]
    .filter((work) => !isHidden(work))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const byTitle = new Map(all.filter((w) => w.type === "article").map((w) => [normalTitle(w.title), w]));
  const paperOf = new Map();
  for (const work of all) {
    if (!DATA_FOR.test(work.title)) continue;
    const paper = byTitle.get(normalTitle(work.title.replace(DATA_FOR, "")));
    if (paper) paperOf.set(work.id, paper);
  }

  const works = all
    // A preprint of a published paper is never shown, not even as a link on the paper.
    .filter((work) => !work.preprintOf)
    .map((raw) => {
      const extra = overrides[raw.id] ?? {};
      const work = { ...raw, ...extra };
      const story = storiesByWork.get(work.id) ?? null;
      const links = [...(raw.links ?? []), ...(extra.links ?? [])];
      const repo = typeof code[work.id] === "string" ? { url: code[work.id] } : code[work.id];
      if (repo) links.push({ label: repo.label ?? "Code", url: repo.url, icon: "fa-brands fa-github" });
      for (const link of story?.links ?? []) {
        if (!links.some((l) => l.url.replace(/\/$/, "") === link.url.replace(/\/$/, ""))) links.push(link);
      }
      const authorCount = work.authors.length;
      return {
        ...work,
        // Structured abstracts start with their first heading ("Aim Historical bird atlases…").
        abstract: work.abstract?.replace(/^(?:Aims?|Background|Summary|Abstract|Introduction|Context)\s+(?=\p{Lu})/u, ""),
        key: keyOf(work, story),
        kind: kindOf(work.type),
        topics: extra.topics ?? raw.topics ?? topicsOf(work),
        featured: featured.includes(work.id),
        lead: work.position === 1,
        senior: work.position === authorCount && authorCount > 2,
        links,
        story,
        cover: coverOf(story),
        image: imageOf(work, story),
        doiUrl: work.doi ? `https://doi.org/${work.doi}` : work.url,
      };
    });

  // Records of one project (the paper, its Zenodo deposit, GBIF dataset, data package…) make one
  // row: each record in `merged` (and each "Data and code for: <paper>" deposit) becomes a button
  // on its main row, with its own links, and is not listed on its own.
  const byId = new Map(works.map((work) => [work.id, work]));
  const merges = new Map(Object.entries(merged));
  for (const [id, paper] of paperOf) if (!merges.has(id)) merges.set(id, { into: paper.id, label: "Data & code" });
  const sameUrl = (a, b) => a && b && a.replace(/\/$/, "").toLowerCase() === b.replace(/\/$/, "").toLowerCase();
  const folded = new Set();
  for (const [id, merge] of merges) {
    const part = byId.get(id);
    const main = byId.get(merge.into);
    if (!part || !main) continue;
    const add = (link) => {
      if (sameUrl(link.url, main.doiUrl) || main.links.some((l) => sameUrl(l.url, link.url))) return;
      main.links.push(link);
    };
    add({ label: merge.label, url: part.doiUrl, icon: merge.icon ?? MERGE_ICONS[part.type] ?? "fa-solid fa-link" });
    for (const link of part.links) add(link);
    folded.add(id);
  }
  return works.filter((work) => !folded.has(work.id));
}

const MERGE_ICONS = {
  dataset: "fa-solid fa-database",
  software: "fa-solid fa-box-archive",
  talk: "fa-solid fa-person-chalkboard",
  poster: "fa-regular fa-file-lines",
  conference: "fa-regular fa-file-lines",
  other: "fa-solid fa-database",
};

/**
 * Thumbnail of a work in the list: `image` from curation.js overrides, else the story's first
 * figure, else the website of its first project. `kind` tells a figure from a website screenshot.
 */
function imageOf(work, story) {
  if (work.image) {
    return { src: work.image, alt: work.imageAlt ?? "", credit: work.imageCredit, kind: work.imageKind ?? "figure" };
  }
  const logo = logos.find((l) => l.ids?.includes(work.id) || l.match?.test(work.title));
  if (logo) return { src: logo.image, alt: logo.imageAlt ?? "", kind: "logo" };
  const cover = coverOf(story);
  if (cover) return { ...cover, kind: "figure" };
  const project = projectsOf(work)[0];
  return project?.image
    ? { src: project.image, alt: project.imageAlt ?? "", credit: project.imageCredit, kind: "figure" }
    : null;
}

/** First image (or video poster) of a story. */
function coverOf(story) {
  for (const block of story?.blocks ?? []) {
    for (const media of block.media) {
      if (media.type === "image") return { src: media.src, alt: media.alt };
      if (media.poster) return { src: media.poster, alt: media.alt };
    }
  }
  return null;
}

export const works = buildWorks();
export const worksById = new Map(works.map((work) => [work.id, work]));
export const worksByKey = new Map(works.map((work) => [work.key, work]));

// Each project takes its name and icon from its topic, and counts the works of that topic.
export const projects = projectDefs.map((project) => {
  const topic = topics.find((t) => t.id === project.topic);
  return {
    ...project,
    title: topic.label,
    icon: topic.icon,
    count: works.filter((work) => work.topics.includes(project.topic)).length,
  };
});

export { topics };

export const stats = {
  papers: works.filter((w) => w.kind === "papers").length,
  data: works.filter((w) => w.kind === "data").length,
  stories: works.filter((w) => w.story).length,
  updated: data.generated,
};

/** "A, B, C … and 64 others", always keeping me in view. */
export function shortAuthors(work, max = 8) {
  const names = work.authors.map((name, index) => ({ name, me: index + 1 === work.position }));
  if (names.length <= max) return { names, more: 0 };
  const shown = names.slice(0, max - 1);
  const me = names.find((n) => n.me);
  if (me && !shown.includes(me)) shown.push(me);
  return { names: shown, more: names.length - shown.length };
}
