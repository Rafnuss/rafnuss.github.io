// Builds a folder shaped like the X archive from a list of post ids, so import-x-archive.mjs can
// read threads without the archive download. Each post is fetched from X's public embed endpoint
// (no login), and its images and videos are downloaded next to it.
//
//   node scripts/research/x-posts-to-archive.mjs <threads.json> <out folder>
//   npm run research:x -- <out folder>
//
// threads.json lists the ids of my posts in each thread: { "<first post id>": ["<id>", …], … }.
// X only shows whole threads to signed-in users, so collect the ids in the browser (see
// .claude/skills/update-research/SKILL.md, "X without the archive").
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { X_HANDLE } from "./lib.mjs";

const [threadsFile, outDir] = process.argv.slice(2);
if (!threadsFile || !outDir) {
  console.error("Usage: node scripts/research/x-posts-to-archive.mjs <threads.json> <out folder>");
  process.exit(1);
}

// The embed widget sends this token; the endpoint answers 404 without it.
const tokenOf = (id) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

async function fetchPost(id) {
  const url = `https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${tokenOf(id)}&lang=en`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
  return response.json();
}

async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
}

const bestMp4 = (media) =>
  (media.video_info?.variants ?? [])
    .filter((variant) => variant.content_type === "video/mp4")
    .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0]?.url;

const dataDir = join(outDir, "data");
const mediaDir = join(dataDir, "tweets_media");
mkdirSync(mediaDir, { recursive: true });

const threads = JSON.parse(readFileSync(threadsFile, "utf8"));
const tweets = [];
for (const ids of Object.values(threads)) {
  for (const id of ids) {
    const post = await fetchPost(id);
    // Long posts come with their full text and links in note_tweet.
    const note = post.note_tweet?.note_tweet_results?.result;
    const media = post.mediaDetails ?? [];
    for (const item of media) {
      if (item.type === "photo") {
        await download(item.media_url_https, join(mediaDir, `${id}-${basename(new URL(item.media_url_https).pathname)}`));
      } else {
        const mp4 = bestMp4(item);
        if (mp4) await download(mp4, join(mediaDir, `${id}-${basename(new URL(mp4).pathname)}`));
      }
    }
    tweets.push({
      tweet: {
        id_str: post.id_str,
        created_at: post.created_at,
        full_text: note?.text ?? post.text,
        in_reply_to_status_id_str: post.in_reply_to_status_id_str,
        in_reply_to_screen_name: post.in_reply_to_screen_name,
        entities: note?.entity_set ?? post.entities,
        extended_entities: { media },
      },
    });
    console.log(`${id}: ${media.length} media`);
  }
}

writeFileSync(join(dataDir, "tweets.js"), `window.YTD.tweets.part0 = ${JSON.stringify(tweets, null, 1)}`);
writeFileSync(join(dataDir, "account.js"), `window.YTD.account.part0 = ${JSON.stringify([{ account: { username: X_HANDLE } }])}`);
console.log(`${tweets.length} posts written to ${outDir}`);
