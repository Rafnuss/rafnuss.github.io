// Shared helpers for the research data scripts (publications and social-media stories).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const DATA_DIR = join(ROOT, "src/data/research");
export const STORIES_DIR = join(DATA_DIR, "stories");
export const PUBLICATIONS_FILE = join(DATA_DIR, "publications.json");
// Story media is served from /research/stories/<story-id>/<file>.
export const MEDIA_DIR = join(ROOT, "public/research/stories");
export const MEDIA_URL = "/research/stories";

export const ORCID = "0000-0002-8185-1020";
export const BLUESKY_HANDLE = "rafnuss.bsky.social";
export const X_HANDLE = "rafnuss";

export async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "User-Agent": "raphaelnussbaumer.com research importer", ...options.headers },
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${url}`);
  }
  return response.json();
}

export async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${url}`);
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  return file;
}

export function readJson(file, fallback = undefined) {
  if (!existsSync(file)) {
    return fallback;
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** Lower-case bare DOI ("10.1111/abc") from a DOI, a doi.org URL or null. */
export function normalizeDoi(value) {
  if (!value) {
    return null;
  }
  const match = String(value).match(/10\.\d{4,9}\/[^\s"'<>]+/i);
  if (!match) {
    return null;
  }
  return match[0]
    .replace(/[.,;:)\]]+$/, "")
    .replace(/\/(full|abstract|pdf|epdf|html)$/i, "")
    .toLowerCase();
}

export function normalizeUrl(value) {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
}

export function slugify(text, maxWords = 6) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !STOP_WORDS.has(word))
    .slice(0, maxWords)
    .join("-");
}

const STOP_WORDS = new Set([
  "a", "an", "the", "of", "in", "on", "and", "for", "with", "from", "to", "by", "at", "using",
  "via", "its", "their", "into",
]);

export function loadPublications() {
  const data = readJson(PUBLICATIONS_FILE);
  if (!data) {
    throw new Error("Run `npm run research:publications` first.");
  }
  return data.works;
}

/**
 * Finds the publication a set of links points to: by DOI, then by the paper's landing page.
 * `aliases` maps extra URLs or post ids to a DOI (see storyLinks in src/data/research/curation.js).
 */
export function matchPublication(links, works, aliases = {}) {
  const byDoi = new Map(works.filter((w) => w.doi).map((w) => [w.doi, w]));
  const byUrl = new Map();
  for (const work of works) {
    for (const url of [work.url, work.oaUrl]) {
      const key = url && normalizeUrl(url);
      if (key) byUrl.set(key, work);
    }
  }
  for (const link of links) {
    if (aliases[link] && byDoi.has(aliases[link])) return byDoi.get(aliases[link]);
    const doi = normalizeDoi(link);
    if (doi && byDoi.has(doi)) return byDoi.get(doi);
    const key = normalizeUrl(link);
    if (key && aliases[key] && byDoi.has(aliases[key])) return byDoi.get(aliases[key]);
    if (key && byUrl.has(key)) return byUrl.get(key);
  }
  return null;
}

/** Story id: `overrides[work].story` from curation.js, or a slug of the title and year. */
export function storyIdFor(work, overrides = {}) {
  return overrides[work.id]?.story ?? `${slugify(work.title, 4)}-${work.year}`;
}

/** Picks, for each paper, the thread with the most media and posts; the others become sources. */
export function bestThreadPerWork(candidates) {
  const byWork = new Map();
  for (const candidate of candidates) {
    const list = byWork.get(candidate.work.id) ?? [];
    list.push(candidate);
    byWork.set(candidate.work.id, list);
  }
  const score = (c) => c.mediaCount * 2 + c.posts.length;
  return [...byWork.values()].map((list) => {
    const [best, ...others] = [...list].sort((a, b) => score(b) - score(a) || a.date.localeCompare(b.date));
    return { ...best, otherSources: others.map((o) => o.source) };
  });
}

export function listStories() {
  if (!existsSync(STORIES_DIR)) return [];
  return readdirSync(STORIES_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => readJson(join(STORIES_DIR, file)));
}

/**
 * Cleans the text of a post into the story's plain-text format: links stay as [label](url),
 * thread counters ("2/4", "1/3 Background") and trailing hashtags are dropped.
 */
export function cleanPostText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/(^|\s)\(?\d{1,2}\s?\/\s?\d{1,2}\)?(?=\s|$)/g, "$1")
    .replace(/\s*🧵\s*/g, " ")
    // "Read more in the thread below ⬇️", "👇 Check out the video in the thread below 👇"…
    .replace(/(?:[👇⬇]\uFE0F?\s*)*[^.!?\n👇⬇)]*\b(?:thread below|see thread|in the thread)\b[^\n👇⬇]*(?:\s*[👇⬇]\uFE0F?)*/giu, "")
    .replace(/(?:\s*[👇⬇]\uFE0F?)+(?=\s|$)/gu, "")
    .replace(/(?:\s*#[\p{L}\p{N}_]+)+\s*$/u, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

let hasFfmpeg;
function ffmpegAvailable() {
  if (hasFfmpeg === undefined) {
    try {
      execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
      hasFfmpeg = true;
    } catch {
      hasFfmpeg = false;
    }
  }
  return hasFfmpeg;
}

/** Shrinks an image to at most 1800 px wide (JPEG); keeps the original when ffmpeg is missing. */
export function optimizeImage(input, output) {
  mkdirSync(dirname(output), { recursive: true });
  if (!ffmpegAvailable()) {
    writeFileSync(output, readFileSync(input));
    return output;
  }
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", input, "-vf", "scale='min(1800,iw)':-2", "-q:v", "3", output],
    { stdio: "inherit" },
  );
  return output;
}

/** Re-encodes a video for the web (H.264, ≤1280 px, faststart) and writes a poster frame. */
export function optimizeVideo(input, output, poster) {
  mkdirSync(dirname(output), { recursive: true });
  if (!ffmpegAvailable()) {
    writeFileSync(output, readFileSync(input));
    return { src: output, poster: null };
  }
  execFileSync(
    "ffmpeg",
    [
      "-y", "-loglevel", "error", "-i", input,
      "-vf", "scale='min(1280,iw)':-2,format=yuv420p",
      "-c:v", "libx264", "-preset", "slow", "-crf", "26",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
      output,
    ],
    { stdio: "inherit" },
  );
  writePoster(output, poster);
  return { src: output, poster };
}

/** Poster of a video: a frame a third of the way in, as first frames are often blank title cards. */
export function writePoster(video, poster) {
  const duration = Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], {
      encoding: "utf8",
    }),
  );
  const at = Number.isFinite(duration) ? (duration / 3).toFixed(2) : "0";
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-ss", at, "-i", video, "-vframes", "1", "-q:v", "3", poster],
    { stdio: "inherit" },
  );
}

export function mediaSize(file) {
  if (!ffmpegAvailable()) return {};
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file],
      { encoding: "utf8" },
    );
    const [width, height] = out.trim().split(",").map(Number);
    return width && height ? { width, height } : {};
  } catch {
    return {};
  }
}

/**
 * True when an import would only add a source to an existing story: the story was edited by hand
 * or comes from another platform. Importers check this before downloading media.
 */
export function keepsExistingStory(id, platform) {
  const existing = readJson(join(STORIES_DIR, `${id}.json`));
  return Boolean(existing && (existing.status === "edited" || existing.sources[0]?.platform !== platform));
}

/**
 * Writes a story unless a hand-edited version exists. A story whose "status" is "edited" is never
 * overwritten: only its list of sources is extended with posts it does not list yet.
 */
export function saveStory(story) {
  const file = join(STORIES_DIR, `${story.id}.json`);
  const existing = readJson(file);
  if (existing) {
    const known = new Set(existing.sources.map((s) => s.url));
    const newSources = story.sources.filter((s) => !known.has(s.url));
    if (existing.status === "edited" || existing.sources[0]?.platform !== story.sources[0]?.platform) {
      if (newSources.length) {
        existing.sources.push(...newSources);
        writeJson(file, existing);
        return "added-source";
      }
      return "kept";
    }
    // Re-import from the same platform: keep the sources another importer added (e.g. the X
    // thread of a story first imported from Bluesky).
    const fresh = new Set(story.sources.map((s) => s.url));
    story.sources.push(...existing.sources.filter((s) => !fresh.has(s.url)));
  }
  writeJson(file, story);
  return existing ? "updated" : "created";
}
