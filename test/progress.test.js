import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import test from "node:test";
import {
  STAGES,
  emptyProgress,
  normalize,
  serialize,
  summaryLines,
} from "../lib/progress.js";
import { writeProgress } from "../lib/store.js";
import { tmpdir } from "node:os";
import path from "node:path";

function sample(overrides = {}) {
  return { ...emptyProgress(), ...overrides };
}

test("study plan order is foundations, academic, then TOEFL", () => {
  assert.deepEqual(
    STAGES.map((stage) => stage.id),
    ["foundations", "academic", "toefl"],
  );
});

test("empty progress round-trips", () => {
  const progress = normalize(emptyProgress());
  assert.equal(serialize(normalize(JSON.parse(serialize(progress)))), serialize(progress));
  assert.match(summaryLines(progress).join("\n"), /考试日期：未定/);
  assert.match(summaryLines(progress).join("\n"), /目标分：未定/);
});

test("committed progress file is the empty seed", async () => {
  const text = await readFile(new URL("../data/progress.json", import.meta.url), "utf8");
  assert.equal(serialize(normalize(JSON.parse(text))), text);
});

test("lesson text is cleaned and completion date defaults to the added date", () => {
  const progress = normalize(sample({
    lessons: [
      {
        id: "les_greeting",
        title: "  日常问候 \n ",
        note: "hello\nhow are you",
        status: "done",
        addedOn: "2026-12-03",
      },
    ],
  }));
  assert.equal(progress.lessons[0].title, "日常问候");
  assert.equal(progress.lessons[0].note, "hello\nhow are you");
  assert.equal(progress.lessons[0].stage, "foundations");
  assert.equal(progress.lessons[0].completedOn, "2026-12-03");
});

test("rejects an impossible date, a duplicate id, and a score above 120", () => {
  assert.throws(() => normalize(sample({
    lessons: [{ id: "les_1", title: "A", status: "planned", addedOn: "2026-02-31" }],
  })), /有效日期/);
  assert.throws(() => normalize(sample({
    lessons: [
      { id: "les_1", title: "A", status: "planned", addedOn: "2026-12-03" },
      { id: "les_1", title: "B", status: "planned", addedOn: "2026-12-03" },
    ],
  })), /重复/);
  assert.throws(() => normalize(sample({ goal: { targetScore: 121 } })), /目标分/);
});

test("drops unknown fields and keeps array order", () => {
  const progress = normalize(sample({
    extra: true,
    vocabulary: [
      { id: "voc_b", word: "book", meaning: "书", status: "learning", addedOn: "2026-12-03", madeUp: 1 },
      { id: "voc_a", word: "apple", meaning: "苹果", status: "known", addedOn: "2026-12-04" },
    ],
  }));
  assert.equal("extra" in progress, false);
  assert.deepEqual(progress.vocabulary.map((item) => item.word), ["book", "apple"]);
  assert.equal("madeUp" in progress.vocabulary[0], false);
});

test("writeProgress stamps the time and leaves no temp file", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "ting-english-"));
  const file = path.join(dir, "progress.json");
  try {
    const saved = await writeProgress(file, emptyProgress(), new Date("2026-12-03T08:00:00.000Z"));
    const text = await readFile(file, "utf8");
    assert.equal(saved.updatedAt, "2026-12-03T08:00:00.000Z");
    assert.equal(text, serialize(saved));
    const names = await readdir(dir);
    assert.equal(names.some((name) => name.endsWith(".tmp")), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
