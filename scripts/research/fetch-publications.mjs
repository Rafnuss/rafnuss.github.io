// Builds src/data/research/publications.json from OpenAlex (all works linked to the ORCID),
// completed with ORCID works that OpenAlex does not attribute to the author.
//
//   npm run research:publications
//
// Hand-made choices (featured papers, topics, hidden works, extra links) live in
// src/data/research/curation.js and are applied by the page, so this file can be regenerated freely.
// Set OPENALEX_API_KEY to use your own OpenAlex quota.
import {
  ORCID,
  PUBLICATIONS_FILE,
  fetchJson,
  normalizeDoi,
  readJson,
  writeJson,
} from "./lib.mjs";

const OPENALEX = "https://api.openalex.org";
const apiKey = process.env.OPENALEX_API_KEY ? `&api_key=${process.env.OPENALEX_API_KEY}` : "";
const SELECT = [
  "id", "doi", "title", "publication_date", "publication_year", "type", "primary_location",
  "best_oa_location", "open_access", "authorships", "cited_by_count", "abstract_inverted_index",
  "biblio",
].join(",");

// Work types that are never shown: reviewer responses, corrections, front matter.
const SKIP_TYPES = new Set(["peer-review", "erratum", "paratext", "retraction", "editorial"]);

const VENUE_BY_DOI_PREFIX = {
  "10.5281/zenodo": "Zenodo",
  "10.15468/": "GBIF",
  "10.48580/": "Catalogue of Life",
  "10.1101/": "bioRxiv",
  "10.32942/": "EcoEvoRxiv",
};
const VENUE_RENAMES = {
  "Journal für Ornithologie": "Journal of Ornithology",
  "Proceedings of the Royal Society B Biological Sciences":
    "Proceedings of the Royal Society B: Biological Sciences",
  "bioRxiv (Cold Spring Harbor Laboratory)": "bioRxiv",
};

function abstractFrom(index) {
  if (!index) return null;
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  const text = words.join(" ").replace(/\s+/g, " ").trim();
  // OpenAlex sometimes stores a heading such as "Abstract" or the journal's boilerplate.
  return text.replace(/^(abstract|summary)\s*:?\s*/i, "") || null;
}

function venueOf(doi, source) {
  for (const [prefix, venue] of Object.entries(VENUE_BY_DOI_PREFIX)) {
    if (doi?.startsWith(prefix)) return venue;
  }
  const name = source?.display_name;
  if (!name) return null;
  return VENUE_RENAMES[name] ?? name.replace(/\s*\(.*\)$/, "");
}

function typeOf(work, venue) {
  const sourceType = work.primary_location?.source?.type;
  switch (work.type) {
    case "preprint":
      return "preprint";
    case "article":
    case "review":
    case "letter":
      return sourceType === "repository" || /rxiv/i.test(venue ?? "") ? "preprint" : "article";
    case "dataset":
      return "dataset";
    case "software":
      return "software";
    case "dissertation":
      return "thesis";
    case "book-chapter":
    case "book":
      return "chapter";
    case "conference-paper":
    case "conference-abstract":
      return "conference";
    default:
      return "other";
  }
}

function isMe(authorship) {
  const orcid = authorship.author?.orcid ?? "";
  return orcid.endsWith(ORCID) || /nussbaumer/i.test(authorship.author?.display_name ?? "");
}

function fromOpenAlex(work) {
  const doi = normalizeDoi(work.doi);
  const venue = venueOf(doi, work.primary_location?.source);
  const authors = work.authorships.map((a) => a.author?.display_name ?? a.raw_author_name);
  const position = work.authorships.findIndex(isMe) + 1;
  const oa = work.best_oa_location;
  return {
    id: doi ?? work.id.replace("https://openalex.org/", ""),
    doi,
    openalex: work.id.replace("https://openalex.org/", ""),
    title: work.title?.replace(/\s+/g, " ").trim(),
    authors,
    position: position || null,
    date: work.publication_date,
    year: work.publication_year,
    venue,
    type: typeOf(work, venue),
    volume: work.biblio?.volume ?? null,
    pages:
      work.biblio?.first_page && work.biblio?.last_page && work.biblio.first_page !== work.biblio.last_page
        ? `${work.biblio.first_page}–${work.biblio.last_page}`
        : (work.biblio?.first_page ?? null),
    openAccess: Boolean(work.open_access?.is_oa),
    url: work.primary_location?.landing_page_url ?? (doi ? `https://doi.org/${doi}` : null),
    oaUrl: oa?.pdf_url ?? oa?.landing_page_url ?? null,
    citations: work.cited_by_count ?? 0,
    abstract: abstractFrom(work.abstract_inverted_index),
  };
}

async function fromDoiCsl(doi, orcidSummary) {
  // Crossref and DataCite both answer CSL-JSON through doi.org content negotiation.
  let csl = {};
  try {
    csl = await fetchJson(`https://doi.org/${doi}`, {
      headers: { Accept: "application/vnd.citationstyles.csl+json" },
    });
  } catch (error) {
    console.warn(`  no metadata for ${doi}: ${error.message}`);
  }
  const parts = csl.issued?.["date-parts"]?.[0] ?? [];
  const year = parts[0] ?? Number(orcidSummary["publication-date"]?.year?.value) ?? null;
  const authors = (csl.author ?? []).map((a) => a.literal ?? [a.given, a.family].filter(Boolean).join(" "));
  const orcidType = orcidSummary.type;
  const type =
    orcidType === "data-set" ? "dataset"
    : orcidType === "preprint" || csl.type === "posted-content" ? "preprint"
    : orcidType === "software" ? "software"
    : orcidType === "dissertation-thesis" ? "thesis"
    : "article";
  return {
    id: doi,
    doi,
    openalex: null,
    title: (csl.title ?? orcidSummary.title?.title?.value ?? "").replace(/\s+/g, " ").trim(),
    authors,
    position: authors.findIndex((name) => /nussbaumer/i.test(name)) + 1 || null,
    date: parts.length ? parts.map((p) => String(p).padStart(2, "0")).join("-") : `${year}`,
    year,
    venue: venueOf(doi, { display_name: csl["container-title"] || csl.publisher }),
    type,
    volume: csl.volume ?? null,
    pages: csl.page ?? null,
    openAccess: type !== "article",
    url: csl.URL ?? `https://doi.org/${doi}`,
    oaUrl: null,
    citations: 0,
    abstract: csl.abstract?.replace(/<[^>]+>/g, "").trim() || null,
  };
}

function titleWords(title) {
  return new Set(
    title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2),
  );
}

function similar(a, b) {
  const x = titleWords(a);
  const y = titleWords(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.max(x.size, y.size) >= 0.75;
}

async function main() {
  console.log("Fetching OpenAlex works…");
  const works = [];
  let cursor = "*";
  while (cursor) {
    const page = await fetchJson(
      `${OPENALEX}/works?filter=author.orcid:${ORCID}&per-page=200&cursor=${cursor}&select=${SELECT}${apiKey}`,
    );
    works.push(...page.results);
    cursor = page.meta.next_cursor;
    if (!page.results.length) break;
  }
  console.log(`  ${works.length} works`);

  const records = works
    .filter((w) => !SKIP_TYPES.has(w.type) && !/^author response/i.test(w.title ?? ""))
    .map(fromOpenAlex);

  console.log("Fetching ORCID works…");
  const orcid = await fetchJson(`https://pub.orcid.org/v3.0/${ORCID}/works`, {
    headers: { Accept: "application/json" },
  });
  const known = new Set(records.map((r) => r.doi).filter(Boolean));
  for (const group of orcid.group) {
    const summary = group["work-summary"][0];
    const doi = group["external-ids"]["external-id"]
      .filter((id) => id["external-id-type"] === "doi")
      .map((id) => normalizeDoi(id["external-id-value"]))
      .find(Boolean);
    if (!doi || known.has(doi)) continue;
    let record;
    try {
      const work = await fetchJson(`${OPENALEX}/works/doi:${doi}?select=${SELECT}${apiKey}`);
      record = SKIP_TYPES.has(work.type) ? null : fromOpenAlex(work);
    } catch {
      record = await fromDoiCsl(doi, summary);
    }
    if (record) {
      console.log(`  + from ORCID: ${record.year} ${record.title.slice(0, 70)}`);
      records.push(record);
      known.add(doi);
    }
  }

  // Same dataset deposited in several repositories: keep one record, remember the other DOIs.
  const byKey = new Map();
  for (const record of records) {
    const key = ["dataset", "software"].includes(record.type)
      ? `${record.type}:${record.title.toLowerCase()}`
      : record.id;
    const first = byKey.get(key);
    if (first) {
      first.alternateDois = [...(first.alternateDois ?? []), record.doi].filter(Boolean);
    } else {
      byKey.set(key, record);
    }
  }
  const unique = [...byKey.values()];

  // Preprints of papers that were published later point to the paper.
  for (const preprint of unique.filter((r) => r.type === "preprint")) {
    const paper = unique.find((r) => r.type === "article" && similar(r.title, preprint.title));
    if (paper) preprint.preprintOf = paper.id;
  }

  unique.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title));

  const previous = readJson(PUBLICATIONS_FILE, { works: [] });
  const previousIds = new Set(previous.works.map((w) => w.id));
  const added = unique.filter((w) => !previousIds.has(w.id));

  writeJson(PUBLICATIONS_FILE, {
    generated: new Date().toISOString().slice(0, 10),
    sources: ["OpenAlex", "ORCID"],
    orcid: ORCID,
    works: unique,
  });
  console.log(`Wrote ${unique.length} works (${added.length} new) to ${PUBLICATIONS_FILE}`);
  for (const work of added.slice(0, 40)) console.log(`  new: ${work.year} [${work.type}] ${work.title.slice(0, 80)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
