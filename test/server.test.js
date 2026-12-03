import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { emptyProgress, serialize } from "../lib/progress.js";
import { createApp } from "../server.js";

async function start(dataFile) {
  const server = createApp({ dataFile });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  return {
    base: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

test("the page saves progress into the git file and refuses a bad save", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "ting-english-"));
  const dataFile = path.join(dir, "progress.json");
  await writeFile(dataFile, serialize(emptyProgress()), "utf8");
  let close = async () => {};
  t.after(async () => {
    await close();
    await rm(dir, { recursive: true, force: true });
  });
  const started = await start(dataFile);
  close = started.close;

  const page = await fetch(`${started.base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Ting-English/);

  const first = await fetch(`${started.base}/api/progress`);
  const opened = await first.json();
  assert.equal(opened.progress.stage, "foundations");
  assert.deepEqual(opened.stages.map((stage) => stage.id), ["foundations", "academic", "toefl"]);

  const next = structuredClone(opened.progress);
  next.lessons.push({
    id: "les_greeting",
    title: "日常问候",
    note: "how are you",
    stage: "foundations",
    status: "done",
    addedOn: "2026-12-03",
    completedOn: "2026-12-03",
  });
  next.vocabulary.push({
    id: "voc_achieve",
    word: "achieve",
    meaning: "实现，达到",
    example: "She achieved her goal.",
    stage: "foundations",
    status: "learning",
    addedOn: "2026-12-03",
  });
  next.practice.push({
    id: "pra_listen",
    date: "2026-12-03",
    kind: "listening",
    minutes: 15,
    note: "慢速对话",
    stage: "foundations",
  });

  const saved = await fetch(`${started.base}/api/progress`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(next),
  });
  assert.equal(saved.status, 200);
  const body = await saved.json();
  assert.equal(body.progress.lessons[0].title, "日常问候");
  assert.equal(body.progress.vocabulary[0].word, "achieve");
  assert.equal(body.progress.practice[0].minutes, 15);
  const fileText = await readFile(dataFile, "utf8");
  assert.match(fileText, /日常问候/);
  assert.match(fileText, /achieve/);
  assert.equal(fileText.at(-1), "\n");

  const beforeBad = fileText;
  const rejected = await fetch(`${started.base}/api/progress`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...next, stage: "somewhere" }),
  });
  assert.equal(rejected.status, 400);
  assert.equal(await readFile(dataFile, "utf8"), beforeBad);

  const escaped = await fetch(`${started.base}/%2e%2e/package.json`);
  assert.equal(escaped.status, 404);
  const escapedBody = await escaped.text();
  assert.equal(escapedBody.includes("ting-english"), false);

  const appJs = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.equal(appJs.includes("localStorage"), false);
  assert.equal(appJs.includes("sessionStorage"), false);
  assert.equal(appJs.includes("indexedDB"), false);
});

test("a broken progress file is reported and left untouched", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "ting-english-"));
  const dataFile = path.join(dir, "progress.json");
  await writeFile(dataFile, "{", "utf8");
  let close = async () => {};
  t.after(async () => {
    await close();
    await rm(dir, { recursive: true, force: true });
  });
  const started = await start(dataFile);
  close = started.close;
  const response = await fetch(`${started.base}/api/progress`);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.error, /JSON/);
  assert.equal(await readFile(dataFile, "utf8"), "{");
});
