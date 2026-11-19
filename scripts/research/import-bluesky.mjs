// Turns Bluesky threads about my papers into stories (src/data/research/stories/*.json) and
// downloads their original images and videos into public/research/stories/<story-id>/.
//
//   npm run research:bluesky
//
// A thread becomes a story when one of its posts links to a paper in publications.json (by DOI or
// landing page), or when its root post is listed in storyLinks in src/data/research/curation.js.
// Stories marked "status": "edited" are never overwritten.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { noStory, overrides, storyLinks } from "../../src/data/research/curation.js";
import {
  BLUESKY_HANDLE,
  MEDIA_DIR,
  MEDIA_URL,
  bestThreadPerWork,
  keepsExistingStory,
  download,
  fetchJson,
  loadPublications,
  matchPublication,
  mediaSize,
  optimizeImage,
  optimizeVideo,
  saveStory,
  storyIdFor,
} from "./lib.mjs";
import { cleanStoryText, linksOfThread } from "./story-text.mjs";

const API = "https://public.api.bsky.app/xrpc";

async function authorPosts(actor) {
  const posts = [];
  let cursor;
  do {
    const url = `${API}/app.bsky.feed.getAuthorFeed?actor=${actor}&limit=100&filter=posts_with_replies${cursor ? `&cursor=${cursor}` : ""}`;
    const page = await fetchJson(url);
    posts.push(...page.feed.map((item) => item.post).filter((post) => post.author.handle === actor));
    cursor = page.feed.length ? page.cursor : null;
  } while (cursor);
  return posts;
}

async function pdsOf(did) {
  const doc = await fetchJson(`https://plc.directory/${did}`);
  return doc.service.find((s) => s.id === "#atproto_pds").serviceEndpoint;
}

/** Text with link and mention facets turned into [label](url); facet offsets are UTF-8 bytes. */
function textWithLinks(record) {
  const bytes = Buffer.from(record.text, "utf8");
  const facets = [...(record.facets ?? [])].sort((a, b) => a.index.byteStart - b.index.byteStart);
  let out = "";
  let at = 0;
  for (const facet of facets) {
    const feature = facet.features[0];
    const label = bytes.subarray(facet.index.byteStart, facet.index.byteEnd).toString("utf8");
    let url = null;
    if (feature.$type === "app.bsky.richtext.facet#link") url = feature.uri;
    if (feature.$type === "app.bsky.richtext.facet#mention") url = `https://bsky.app/profile/${feature.did}`;
    if (!url || facet.index.byteStart < at) continue;
    out += bytes.subarray(at, facet.index.byteStart).toString("utf8");
    out += `[${label}](${url})`;
    at = facet.index.byteEnd;
  }
  return out + bytes.subarray(at).toString("utf8");
}

function postUrl(post) {
  return `https://bsky.app/profile/${post.author.handle}/post/${post.uri.split("/").pop()}`;
}

function linksOfPost(post) {
  const links = [];
  for (const facet of post.record.facets ?? []) {
    for (const feature of facet.features) if (feature.uri) links.push(feature.uri);
  }
  const external = post.record.embed?.external ?? post.record.embed?.media?.external;
  if (external?.uri) links.push(external.uri);
  // Some clients post links without facets: take URLs and DOIs from the text as well.
  for (const match of post.record.text.matchAll(/https?:\/\/[^\s)\]]+|\b(?:dx\.)?doi\.org\/10\.[^\s)\]]+/gi)) {
    links.push(match[0].startsWith("http") ? match[0] : `https://${match[0]}`);
  }
  return links;
}

/** Media blobs of a post: images (with alt text) and videos. */
function mediaOfPost(post) {
  const embed = post.record.embed ?? {};
  const inner = embed.media ?? embed;
  if (inner.$type === "app.bsky.embed.images") {
    return inner.images.map((image) => ({
      type: "image",
      cid: image.image.ref.$link,
      mime: image.image.mimeType,
      alt: image.alt ?? "",
    }));
  }
  if (inner.$type === "app.bsky.embed.video") {
    return [{ type: "video", cid: inner.video.ref.$link, mime: inner.video.mimeType, alt: inner.alt ?? "" }];
  }
  return [];
}

function threadsOf(posts) {
  const byUri = new Map(posts.map((post) => [post.uri, post]));
  const rootOf = (post) => {
    let current = post;
    while (current.record.reply && byUri.has(current.record.reply.parent.uri)) {
      current = byUri.get(current.record.reply.parent.uri);
    }
    return current;
  };
  const threads = new Map();
  for (const post of posts) {
    const root = rootOf(post);
    // Replies to other people's posts are conversations, not my threads.
    if (root.record.reply) continue;
    if (!threads.has(root.uri)) threads.set(root.uri, []);
    threads.get(root.uri).push(post);
  }
  for (const thread of threads.values()) {
    thread.sort((a, b) => a.record.createdAt.localeCompare(b.record.createdAt) || a.uri.localeCompare(b.uri));
  }
  return [...threads.values()];
}

async function saveMedia(item, storyId, index, pds, did, workDir) {
  const raw = join(workDir, `${item.cid}`);
  await download(`${pds}/xrpc/com.atproto.sync.getBlob?did=${did}&cid=${item.cid}`, raw);
  const base = `bsky-${String(index).padStart(2, "0")}`;
  const dir = join(MEDIA_DIR, storyId);
  if (item.type === "image") {
    const file = optimizeImage(raw, join(dir, `${base}.jpg`));
    return { type: "image", src: `${MEDIA_URL}/${storyId}/${base}.jpg`, alt: item.alt, ...mediaSize(file) };
  }
  const { src, poster } = optimizeVideo(raw, join(dir, `${base}.mp4`), join(dir, `${base}.jpg`));
  return {
    type: "video",
    src: `${MEDIA_URL}/${storyId}/${base}.mp4`,
    poster: poster ? `${MEDIA_URL}/${storyId}/${base}.jpg` : null,
    alt: item.alt,
    ...mediaSize(src),
  };
}

async function main() {
  const works = loadPublications();
  console.log(`Fetching Bluesky posts of ${BLUESKY_HANDLE}…`);
  const posts = await authorPosts(BLUESKY_HANDLE);
  const threads = threadsOf(posts);
  console.log(`  ${posts.length} posts in ${threads.length} threads`);

  const did = posts[0]?.author.did;
  const pds = did ? await pdsOf(did) : null;
  const workDir = mkdtempSync(join(tmpdir(), "bsky-"));

  const candidates = [];
  for (const thread of threads) {
    const urls = thread.map(postUrl);
    const work = matchPublication([...urls, ...thread.flatMap(linksOfPost)], works, storyLinks);
    if (!work || noStory.includes(work.id)) continue;
    const date = thread[0].record.createdAt.slice(0, 10);
    candidates.push({
      work,
      posts: thread,
      date,
      mediaCount: thread.reduce((n, post) => n + mediaOfPost(post).length, 0),
      source: { platform: "bluesky", url: urls[0], date },
    });
  }

  try {
    for (const { work, posts: thread, date, source, otherSources } of bestThreadPerWork(candidates)) {
      const storyId = storyIdFor(work, overrides);
      console.log(`→ ${storyId} (${thread.length} posts)`);
      if (keepsExistingStory(storyId, "bluesky")) {
        console.log(`  ${saveStory({ id: storyId, sources: [source, ...otherSources], blocks: [] })}`);
        continue;
      }
      const blocks = [];
      let mediaIndex = 0;
      for (const post of thread) {
        const media = [];
        for (const item of mediaOfPost(post)) {
          mediaIndex += 1;
          media.push(await saveMedia(item, storyId, mediaIndex, pds, did, workDir));
        }
        const text = cleanStoryText(textWithLinks(post.record), work);
        if (!text && !media.length) continue;
        blocks.push({ text, media, date: post.record.createdAt.slice(0, 10), url: postUrl(post) });
      }

      const result = saveStory({
        id: storyId,
        doi: work.id,
        status: "imported",
        date,
        sources: [source, ...otherSources],
        links: linksOfThread(thread.flatMap(linksOfPost), work),
        blocks,
      });
      console.log(`  ${result}`);
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
