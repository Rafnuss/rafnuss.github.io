// Text clean-up shared by the Bluesky and X importers.
import { cleanPostText, normalizeDoi } from "./lib.mjs";

const MARKDOWN_LINK = /\[([^\]]*)\]\(([^)\s]+)\)/g;
const BARE_URL = /\bhttps?:\/\/[^\s)\]]+|\b(?:doi\.org|dx\.doi\.org)\/10\.[^\s)\]]+/gi;

function pointsToPaper(url, work) {
  const doi = normalizeDoi(url);
  return Boolean(doi && work.doi && (doi === work.doi || work.doi.startsWith(doi.replace(/[.…]+$/, ""))));
}

/**
 * Story text of one post: drops thread counters, trailing hashtags and the link to the story's
 * own paper (the story header already links to it), with the line it sat on when nothing but a
 * label such as "Open Access:" or "📄" is left.
 */
export function cleanStoryText(text, work) {
  const lines = cleanPostText(text).split("\n");
  const kept = [];
  for (const line of lines) {
    let hadPaperLink = false;
    let out = line.replace(MARKDOWN_LINK, (whole, label, url) => {
      if (pointsToPaper(url, work)) {
        hadPaperLink = true;
        return "";
      }
      return whole;
    });
    out = out.replace(BARE_URL, (url) => {
      if (pointsToPaper(url, work)) {
        hadPaperLink = true;
        return "";
      }
      return url;
    });
    if (hadPaperLink) {
      const rest = out
        .replace(/[\p{Extended_Pictographic}️‍]/gu, "")
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .trim();
      const words = rest ? rest.split(/\s+/) : [];
      if (!words.length || (words.length <= 5 && /paper|open|access|read|doi|link|here|out|article/i.test(rest))) {
        continue;
      }
      out = out
        .replace(/\s*[🔗📄📜📰]\uFE0F?\s*$/u, "")
        .replace(/\s{2,}/g, " ")
        .replace(/\s+([.,!?])/g, "$1")
        .trim();
    }
    kept.push(out);
  }
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const LINK_LABELS = [
  [/github\.com/i, "Code"],
  [/zenodo\.org|doi\.org\/10\.5281/i, "Data"],
  [/youtu\.?be|vimeo\.com/i, "Video"],
  [/geopressure\.org\/([^/]+)/i, (m) => m[1]],
  [/raphaelnussbaumer\.com\/([^/]+)/i, (m) => m[1]],
];

/** Links of a thread worth showing in the story header (code, data, apps), without duplicates. */
export function linksOfThread(urls, work) {
  const seen = new Set();
  const out = [];
  for (const raw of urls) {
    const url = raw.replace(/[.,;)]+$/, "");
    if (pointsToPaper(url, work)) continue;
    if (/bsky\.app\/profile|(?:x|twitter)\.com\/|t\.co\//i.test(url)) continue;
    let key;
    try {
      const parsed = new URL(url);
      key = `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/$/, "")}`;
    } catch {
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    let label = key.split("/")[0];
    for (const [pattern, name] of LINK_LABELS) {
      const match = url.match(pattern);
      if (match) {
        label = typeof name === "function" ? name(match) : name;
        break;
      }
    }
    out.push({ label, url });
  }
  return out;
}
