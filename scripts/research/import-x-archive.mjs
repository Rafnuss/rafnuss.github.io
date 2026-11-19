// Turns X (Twitter) threads about my papers into stories, from the archive X lets you download
// (Settings → Your account → Download an archive of your data).
//
//   npm run research:x -- ~/Downloads/twitter-2026-11-20-….zip      (or the unzipped folder)
//   npm run research:x -- <archive> --dry-run                       (only list what it finds)
//
// A thread becomes a story when one of its posts links to a paper in publications.json (by DOI or
// landing page), or when one of its posts is listed in storyLinks in src/data/research/curation.js.
// Papers that already have a Bluesky story keep it; the X thread is added to its sources.
// Stories marked "status": "edited" are never overwritten.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { noStory, overrides, storyLinks } from "../../src/data/research/curation.js";
import {
  MEDIA_DIR,
  MEDIA_URL,
  X_HANDLE,
  bestThreadPerWork,
  keepsExistingStory,
  loadPublications,
  matchPublication,
  mediaSize,
  optimizeImage,
  optimizeVideo,
  saveStory,
  storyIdFor,
} from "./lib.mjs";
import { cleanStoryText, linksOfThread } from "./story-text.mjs";

/** Reads one of the archive's `window.YTD.<name>.partN = [...]` files without running it. */
function readYtd(file) {
  const text = readFileSync(file, "utf8");
  return JSON.parse(text.slice(text.indexOf("=") + 1).trim().replace(/;$/, ""));
}

function openArchive(path) {
  if (statSync(path).isDirectory()) {
    return { dir: existsSync(join(path, "data")) ? join(path, "data") : path, cleanup: () => {} };
  }
  const dir = mkdtempSync(join(tmpdir(), "x-archive-"));
  try {
    execFileSync("unzip", ["-q", path, "data/tweets*.js", "data/account.js", "data/tweets_media/*", "-d", dir], {
      stdio: ["ignore", "inherit", "inherit"],
    });
  } catch (error) {
    // 11: some of the patterns matched nothing (an archive without media, for instance).
    if (error.status !== 11) throw error;
  }
  return { dir: join(dir, "data"), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

const decodeEntities = (text) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Text with t.co links expanded to [display](url), media links removed and mentions linked. */
function textOf(tweet) {
  // X's character offsets are unreliable around emoji, so links are replaced by their t.co text.
  let text = decodeEntities(tweet.full_text);
  for (const media of tweet.extended_entities?.media ?? tweet.entities?.media ?? []) {
    text = text.split(media.url).join("");
  }
  for (const link of tweet.entities?.urls ?? []) {
    text = text.split(link.url).join(`[${link.display_url}](${link.expanded_url})`);
  }
  // Replies start with the @handles they answer: drop that prefix, then link the other mentions.
  text = text.replace(/^(?:@\w+\s+)+/, "");
  for (const mention of tweet.entities?.user_mentions ?? []) {
    text = text.replace(
      new RegExp(`(^|[^\\w\\[])@${mention.screen_name}\\b`, "g"),
      `$1[@${mention.screen_name}](https://x.com/${mention.screen_name})`,
    );
  }
  return text.trim();
}

function linksOf(tweet) {
  return (tweet.entities?.urls ?? []).map((u) => u.expanded_url).filter(Boolean);
}

function mediaFilesOf(tweet, mediaDir, files) {
  const media = tweet.extended_entities?.media ?? [];
  const own = files.filter((file) => file.startsWith(`${tweet.id_str}-`));
  return media
    .map((m) => {
      const isVideo = m.type === "video" || m.type === "animated_gif";
      const name = isVideo
        ? own.find((file) => file.endsWith(".mp4"))
        : own.find((file) => file.endsWith(`-${basename(new URL(m.media_url_https).pathname)}`));
      return name ? { type: isVideo ? "video" : "image", file: join(mediaDir, name), alt: m.ext_alt_text ?? "" } : null;
    })
    .filter(Boolean);
}

function isoDate(createdAt) {
  return new Date(createdAt).toISOString().slice(0, 10);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const path = args.find((arg) => !arg.startsWith("--"));
  if (!path) {
    console.error("Usage: npm run research:x -- <archive.zip or folder> [--dry-run]");
    process.exit(1);
  }

  const works = loadPublications();
  const { dir, cleanup } = openArchive(path);
  try {
    const account = existsSync(join(dir, "account.js")) ? readYtd(join(dir, "account.js"))[0].account : {};
    const handle = account.username ?? X_HANDLE;
    const tweetFiles = readdirSync(dir).filter((file) => /^tweets(-part\d+)?\.js$/.test(file));
    const tweets = tweetFiles.flatMap((file) => readYtd(join(dir, file))).map((item) => item.tweet ?? item);
    const mediaDir = join(dir, "tweets_media");
    const mediaFiles = existsSync(mediaDir) ? readdirSync(mediaDir) : [];
    console.log(`${tweets.length} posts and ${mediaFiles.length} media files from @${handle}`);

    // Threads: chains of my own replies to my own posts. Retweets are skipped.
    const mine = tweets.filter((t) => !t.full_text.startsWith("RT @"));
    const byId = new Map(mine.map((t) => [t.id_str, t]));
    const rootOf = (tweet) => {
      let current = tweet;
      while (current.in_reply_to_status_id_str && byId.has(current.in_reply_to_status_id_str)) {
        current = byId.get(current.in_reply_to_status_id_str);
      }
      return current;
    };
    const threads = new Map();
    for (const tweet of mine) {
      const root = rootOf(tweet);
      if (root.in_reply_to_status_id_str && root.in_reply_to_screen_name !== handle) continue;
      if (!threads.has(root.id_str)) threads.set(root.id_str, []);
      threads.get(root.id_str).push(tweet);
    }

    const url = (tweet) => `https://x.com/${handle}/status/${tweet.id_str}`;
    const candidates = [];
    for (const thread of threads.values()) {
      thread.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const work = matchPublication([...thread.map(url), ...thread.flatMap(linksOf)], works, storyLinks);
      if (!work || noStory.includes(work.id)) continue;
      const date = isoDate(thread[0].created_at);
      candidates.push({
        work,
        posts: thread,
        date,
        mediaCount: thread.reduce((n, t) => n + (t.extended_entities?.media?.length ?? 0), 0),
        source: { platform: "x", url: url(thread[0]), date },
      });
    }
    console.log(`${candidates.length} threads about ${new Set(candidates.map((c) => c.work.id)).size} papers`);

    for (const { work, posts, date, source, otherSources, mediaCount } of bestThreadPerWork(candidates)) {
      const storyId = storyIdFor(work, overrides);
      console.log(`→ ${storyId}: ${posts.length} posts, ${mediaCount} media, ${source.url}`);
      if (dryRun) continue;
      if (keepsExistingStory(storyId, "x")) {
        console.log(`  ${saveStory({ id: storyId, sources: [source, ...otherSources], blocks: [] })}`);
        continue;
      }

      const blocks = [];
      let mediaIndex = 0;
      for (const tweet of posts) {
        const media = [];
        for (const item of mediaFilesOf(tweet, mediaDir, mediaFiles)) {
          mediaIndex += 1;
          const base = `x-${String(mediaIndex).padStart(2, "0")}`;
          const out = join(MEDIA_DIR, storyId);
          if (item.type === "image") {
            const file = optimizeImage(item.file, join(out, `${base}.jpg`));
            media.push({ type: "image", src: `${MEDIA_URL}/${storyId}/${base}.jpg`, alt: item.alt, ...mediaSize(file) });
          } else {
            const { src, poster } = optimizeVideo(item.file, join(out, `${base}.mp4`), join(out, `${base}.jpg`));
            media.push({
              type: "video",
              src: `${MEDIA_URL}/${storyId}/${base}.mp4`,
              poster: poster ? `${MEDIA_URL}/${storyId}/${base}.jpg` : null,
              alt: item.alt,
              ...mediaSize(src),
            });
          }
        }
        const text = cleanStoryText(textOf(tweet), work);
        if (!text && !media.length) continue;
        blocks.push({ text, media, date: isoDate(tweet.created_at), url: url(tweet) });
      }

      const result = saveStory({
        id: storyId,
        doi: work.id,
        status: "imported",
        date,
        sources: [source, ...otherSources],
        links: linksOfThread(posts.flatMap(linksOf), work),
        blocks,
      });
      console.log(`  ${result}`);
    }
  } finally {
    cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
