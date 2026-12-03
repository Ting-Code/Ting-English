const FALLBACK_LIMITS = {
  title: 200,
  note: 2000,
  word: 80,
  meaning: 200,
  example: 300,
  minutes: 1440,
  score: 120,
};

const TABS = [
  ["overview", "总览"],
  ["lessons", "课程"],
  ["vocabulary", "单词"],
  ["practice", "练习"],
];

let progress = null;
let stages = [];
let kinds = [];
let limits = { ...FALLBACK_LIMITS };
let tab = "overview";
let vocabQuery = "";
let editing = null;
let saving = false;
let status = { type: "idle", text: "进度来自 data/progress.json。写入成功后再提交 git。" };

const app = document.querySelector("#app");

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function today() {
  const date = new Date();
  const z = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${z(date.getMonth() + 1)}-${z(date.getDate())}`;
}

function cloneProgress() {
  return JSON.parse(JSON.stringify(progress));
}

function stageName(id) {
  return stages.find((stage) => stage.id === id)?.title || id;
}

function kindName(id) {
  return kinds.find((kind) => kind.id === id)?.label || id;
}

function limit(name) {
  return limits[name] || FALLBACK_LIMITS[name];
}

function newId(prefix) {
  const taken = new Set([
    ...progress.lessons.map((item) => item.id),
    ...progress.vocabulary.map((item) => item.id),
    ...progress.practice.map((item) => item.id),
  ]);
  let id = "";
  do {
    id = `${prefix}_${today().replaceAll("-", "")}_${Math.random().toString(36).slice(2, 6)}`;
  } while (taken.has(id));
  return id;
}

function dateDesc(pick) {
  return (a, b) => (pick(a) < pick(b) ? 1 : pick(a) > pick(b) ? -1 : 0);
}

function formatWhen(iso) {
  if (!iso) return "还没有保存过";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("zh-CN", { hour12: false });
}

function setStatus(type, text) {
  status = { type, text };
  const el = document.querySelector("#status");
  if (!el) return;
  el.className = `status ${type}`;
  el.textContent = text;
}

function showFatal(message) {
  app.innerHTML = `
    <div class="fatal">
      <h1>Ting-English</h1>
      <p>${esc(message)}</p>
      <p>进度没有被改写。可以在仓库目录运行 <code>npm run check</code> 查看原因。手改完 <code>data/progress.json</code> 后刷新这个页面。</p>
    </div>`;
}

async function load() {
  let response;
  try {
    response = await fetch("/api/progress", { cache: "no-store" });
  } catch {
    throw new Error("没连上本地服务。请在仓库目录运行 npm start，然后打开 http://127.0.0.1:4173。不要直接双击 HTML 文件。");
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (!response.ok) throw new Error(body.error || "读不到 data/progress.json");
  progress = body.progress;
  stages = body.stages || [];
  kinds = body.practiceKinds || [];
  limits = { ...FALLBACK_LIMITS, ...(body.limits || {}) };
}

function field(label, control, wide = false) {
  return `<label class="${wide ? "wide" : ""}"><span>${esc(label)}</span>${control}</label>`;
}

function inputHtml({ type, name, value = "", placeholder = "", maxLength, required = false, min, max }) {
  const attrs = [
    `type="${esc(type)}"`,
    `name="${esc(name)}"`,
    `value="${esc(value)}"`,
  ];
  if (placeholder) attrs.push(`placeholder="${esc(placeholder)}"`);
  if (maxLength) attrs.push(`maxlength="${Number(maxLength)}"`);
  if (min != null) attrs.push(`min="${Number(min)}"`);
  if (max != null) attrs.push(`max="${Number(max)}"`);
  if (required) attrs.push("required");
  return `<input ${attrs.join(" ")}>`;
}

function textareaHtml(name, value, maxLength, placeholder) {
  return `<textarea name="${esc(name)}" maxlength="${Number(maxLength)}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
}

function selectHtml(name, options, selected) {
  const html = options
    .map((option) => `<option value="${esc(option.value)}"${option.value === selected ? " selected" : ""}>${esc(option.label)}</option>`)
    .join("");
  return `<select name="${esc(name)}">${html}</select>`;
}

function stageOptions() {
  return stages.map((stage) => ({ value: stage.id, label: stage.title }));
}

function pill(ok, text) {
  return `<span class="pill ${ok ? "ok" : "todo"}">${esc(text)}</span>`;
}

function formValue(form, name) {
  return String(new FormData(form).get(name) ?? "").trim();
}

function render() {
  const y = window.scrollY;
  app.innerHTML = page();
  window.scrollTo(0, y);
}

function page() {
  const done = progress.lessons.filter((item) => item.status === "done").length;
  const planned = progress.lessons.length - done;
  const learning = progress.vocabulary.filter((item) => item.status === "learning").length;
  const known = progress.vocabulary.length - learning;
  const minutes = progress.practice.reduce((sum, item) => sum + item.minutes, 0);
  const score = progress.goal.targetScore === null ? "未定" : progress.goal.targetScore;
  const stats = [
    ["已完成课程", done, planned ? `还有 ${planned} 课在计划里` : "计划里没有待学课程"],
    ["在学单词", learning, `已认识 ${known}`],
    ["练习次数", progress.practice.length, `累计 ${minutes} 分钟`],
    ["目标分", score, progress.goal.testDate ? `考试日期 ${progress.goal.testDate}` : "考试日期未定"],
  ];
  return `
    <div class="wrap">
      <header class="top">
        <h1>Ting-English</h1>
        <p class="lede">英语和托福的进度本。记录写在 <code>data/progress.json</code>，用 git 在几台电脑之间同步。</p>
        <p id="status" class="status ${esc(status.type)}">${esc(status.text)}</p>
      </header>
      <section aria-labelledby="stage-heading">
        <h2 id="stage-heading" class="visually-hidden">学习阶段</h2>
        <div class="stages">
          ${stages.map((stage) => stageCard(stage)).join("")}
        </div>
        <p class="plan-line">学习顺序：通用英语基础 → 学术英语 → 托福题型。考试日期和目标分都还没定时，就停在当前这一步即可。</p>
      </section>
      <section class="stats" aria-label="进度数字">
        ${stats.map(([label, value, detail]) => `<article class="stat"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`).join("")}
      </section>
      <nav class="tabs" aria-label="记录类型">
        ${TABS.map(([id, label]) => `<button type="button" data-action="tab" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ""}>${label}</button>`).join("")}
      </nav>
      ${panel()}
      <footer>
        <p>看到「已写入 data/progress.json」之后，在仓库目录执行 <code>git add data/progress.json</code>，再 commit、push。另一台电脑先 <code>git pull</code>，然后 <code>npm start</code>。</p>
        <p>最近写入：${esc(formatWhen(progress.updatedAt))}</p>
      </footer>
    </div>`;
}

function stageCard(stage) {
  const current = stage.id === progress.stage;
  return `
    <button type="button" class="stage${current ? " is-current" : ""}" data-action="set-stage" data-stage="${esc(stage.id)}" aria-current="${current ? "step" : "false"}">
      <span class="stage-order">第 ${esc(stage.order)} 步</span>
      <strong>${esc(stage.title)}</strong>
      <em lang="en">${esc(stage.english)}</em>
      <span class="focus">${esc(stage.focus)}</span>
      <span class="${current ? "now" : "set"}">${current ? "当前阶段" : "设为当前"}</span>
    </button>`;
}

function panel() {
  if (tab === "lessons") return lessonsPanel();
  if (tab === "vocabulary") return vocabPanel();
  if (tab === "practice") return practicePanel();
  return overviewPanel();
}

function overviewPanel() {
  const empty = progress.lessons.length + progress.vocabulary.length + progress.practice.length === 0;
  return `${empty ? starter() : recent()}${goalCard()}`;
}

function starter() {
  return `
    <section class="card empty-start">
      <h2>从基础开始记</h2>
      <p>还没有记录。按这个顺序用就行：</p>
      <ol>
        <li>在「课程」里写下今天要学的一课，学完再标为完成。</li>
        <li>生词放进「单词」，记住了就标为认识。</li>
        <li>练了听力、口语、阅读或写作，在「练习」里留一行。</li>
      </ol>
      <div class="actions">
        <button type="button" class="primary" data-action="tab" data-tab="lessons">去记一课</button>
        <button type="button" data-action="tab" data-tab="vocabulary">去加单词</button>
        <button type="button" data-action="tab" data-tab="practice">去记练习</button>
      </div>
    </section>`;
}

function recent() {
  const planned = progress.lessons.filter((item) => item.status === "planned").slice().sort(dateDesc((item) => item.addedOn));
  const learning = progress.vocabulary.filter((item) => item.status === "learning").slice().sort(dateDesc((item) => item.addedOn));
  const practice = progress.practice.slice().sort(dateDesc((item) => item.date));
  return `
    <section class="card">
      <h2>计划中的课程</h2>
      ${planned.length ? itemList(planned.slice(0, 5).map(lessonItem)) : `<p class="empty">${progress.lessons.length ? "计划中的课都完成了。" : "还没加课程。"}</p>`}
      <div class="jump"><button type="button" data-action="tab" data-tab="lessons">查看全部课程</button></div>
    </section>
    <section class="card">
      <h2>在学的单词</h2>
      ${learning.length ? itemList(learning.slice(0, 8).map(vocabItem)) : `<p class="empty">${progress.vocabulary.length ? "单词都标成认识了。" : "还没加单词。"}</p>`}
      <div class="jump"><button type="button" data-action="tab" data-tab="vocabulary">查看全部单词</button></div>
    </section>
    <section class="card">
      <h2>最近练习</h2>
      ${practice.length ? itemList(practice.slice(0, 5).map(practiceItem)) : `<p class="empty">还没有练习记录。</p>`}
      <div class="jump"><button type="button" data-action="tab" data-tab="practice">查看全部练习</button></div>
    </section>`;
}

function itemList(html) {
  return `<div class="list-body">${html.join("")}</div>`;
}

function goalCard() {
  return `
    <section class="card">
      <h2>考试目标</h2>
      <p class="hint">还没定日期和分数的话，留空就行。托福总分是 0 到 120。</p>
      <form data-form="goal" autocomplete="off">
        <div class="fields">
          ${field("考试日期", inputHtml({ type: "date", name: "testDate", value: progress.goal.testDate || "" }))}
          ${field("目标分", inputHtml({ type: "number", name: "targetScore", value: progress.goal.targetScore ?? "", placeholder: "还没定", min: 0, max: limit("score") }))}
        </div>
        <div class="form-actions"><button type="submit" class="primary">保存考试目标</button></div>
      </form>
    </section>`;
}

function lessonsPanel() {
  return `
    ${lessonForm(null)}
    <section class="card list">
      <h2>课程列表</h2>
      ${progress.lessons.length ? groupLessons() : `<p class="empty">还没有课程。</p>`}
    </section>`;
}

function groupLessons() {
  const planned = progress.lessons.filter((item) => item.status === "planned").slice().sort(dateDesc((item) => item.addedOn));
  const done = progress.lessons.filter((item) => item.status === "done").slice().sort(dateDesc((item) => item.completedOn || ""));
  return `
    <h3>计划中（${planned.length}）</h3>
    ${planned.length ? itemList(planned.map(lessonItem)) : `<p class="empty">没有待学的课程。</p>`}
    <h3>已完成（${done.length}）</h3>
    ${done.length ? itemList(done.map(lessonItem)) : `<p class="empty">还没有完成的课程。</p>`}`;
}

function lessonForm(existing) {
  const editingThis = existing && editing?.type === "lesson" && editing.id === existing.id;
  if (existing && !editingThis) return "";
  const value = existing || { title: "", note: "", stage: progress.stage, status: "planned", completedOn: today() };
  return `
    <section class="${existing ? "edit-form" : "card"}">
      ${existing ? "" : "<h2>添加课程</h2>"}
      <form data-form="${existing ? "edit-lesson" : "add-lesson"}" data-id="${esc(existing?.id || "")}" autocomplete="off">
        <div class="fields">
          ${field("标题", inputHtml({ type: "text", name: "title", value: value.title, placeholder: "例如：元音发音，或日常问候", maxLength: limit("title"), required: true }), true)}
          ${field("阶段", selectHtml("stage", stageOptions(), value.stage))}
          ${existing ? "" : field("状态", selectHtml("status", [{ value: "planned", label: "计划中" }, { value: "done", label: "已完成" }], "planned"))}
          ${existing ? "" : field("日期", inputHtml({ type: "date", name: "date", value: today(), required: true }))}
          ${existing && existing.status === "done" ? field("完成日期", inputHtml({ type: "date", name: "completedOn", value: existing.completedOn || today(), required: true })) : ""}
          ${field("备注", textareaHtml("note", value.note, limit("note"), "今天学到哪、哪里还不熟（可选）"), true)}
        </div>
        <div class="form-actions"><button type="submit" class="primary">${existing ? "保存修改" : "添加课程"}</button></div>
      </form>
    </section>`;
}

function lessonItem(lesson) {
  const open = editing?.type === "lesson" && editing.id === lesson.id;
  const when = lesson.status === "done" ? `完成于 ${lesson.completedOn}` : `添加于 ${lesson.addedOn}`;
  return `
    <article class="item">
      <div class="item-head">
        <h3>${esc(lesson.title)}</h3>
        ${pill(lesson.status === "done", lesson.status === "done" ? "已完成" : "计划中")}
      </div>
      <p class="meta">${esc(stageName(lesson.stage))} · ${esc(when)}</p>
      ${lesson.note ? `<p class="note">${esc(lesson.note)}</p>` : ""}
      <div class="actions">
        <button type="button" data-action="toggle-lesson" data-id="${esc(lesson.id)}">${lesson.status === "done" ? "改回计划" : "标为完成"}</button>
        <button type="button" data-action="edit" data-kind="lesson" data-id="${esc(lesson.id)}">${open ? "收起" : "修改"}</button>
        <button type="button" class="danger" data-action="delete-lesson" data-id="${esc(lesson.id)}">删除</button>
      </div>
      ${lessonForm(lesson)}
    </article>`;
}

function vocabPanel() {
  return `
    <section class="card">
      <h2>添加单词</h2>
      <form data-form="add-vocab" autocomplete="off">
        <div class="fields">
          ${field("单词", inputHtml({ type: "text", name: "word", placeholder: "achieve", maxLength: limit("word"), required: true }))}
          ${field("意思", inputHtml({ type: "text", name: "meaning", placeholder: "实现，达到", maxLength: limit("meaning"), required: true }))}
          ${field("例句", inputHtml({ type: "text", name: "example", placeholder: "She achieved her goal.（可选）", maxLength: limit("example") }), true)}
          ${field("阶段", selectHtml("stage", stageOptions(), progress.stage))}
        </div>
        <div class="form-actions"><button type="submit" class="primary">添加单词</button></div>
      </form>
    </section>
    <section class="card list">
      <h2>单词本</h2>
      <label class="wide">筛选
        <input id="vocab-query" type="search" value="${esc(vocabQuery)}" placeholder="单词或中文意思">
      </label>
      <div id="vocab-list">${vocabListHtml()}</div>
    </section>`;
}

function vocabListHtml() {
  const query = vocabQuery.trim().toLowerCase();
  const items = progress.vocabulary.filter((item) => {
    if (!query) return true;
    return `${item.word}\n${item.meaning}\n${item.example}`.toLowerCase().includes(query);
  });
  const ordered = [
    ...items.filter((item) => item.status === "learning").sort(dateDesc((item) => item.addedOn)),
    ...items.filter((item) => item.status === "known").sort(dateDesc((item) => item.addedOn)),
  ];
  const count = query ? `<p class="hint">显示 ${ordered.length} / ${progress.vocabulary.length}</p>` : "";
  if (!ordered.length) {
    return `${count}<p class="empty">${query ? `没有符合「${esc(query)}」的单词。` : "还没有单词。"}</p>`;
  }
  return count + itemList(ordered.map(vocabItem));
}

function vocabForm(existing) {
  if (!existing || editing?.type !== "vocabulary" || editing.id !== existing.id) return "";
  return `
    <form class="edit-form" data-form="edit-vocab" data-id="${esc(existing.id)}" autocomplete="off">
      <div class="fields">
        ${field("单词", inputHtml({ type: "text", name: "word", value: existing.word, maxLength: limit("word"), required: true }))}
        ${field("意思", inputHtml({ type: "text", name: "meaning", value: existing.meaning, maxLength: limit("meaning"), required: true }))}
        ${field("例句", inputHtml({ type: "text", name: "example", value: existing.example, maxLength: limit("example") }), true)}
        ${field("阶段", selectHtml("stage", stageOptions(), existing.stage))}
      </div>
      <div class="form-actions"><button type="submit" class="primary">保存修改</button></div>
    </form>`;
}

function vocabItem(item) {
  const open = editing?.type === "vocabulary" && editing.id === item.id;
  return `
    <article class="item">
      <div class="item-head">
        <h3 lang="en">${esc(item.word)}</h3>
        ${pill(item.status === "known", item.status === "known" ? "已认识" : "在学")}
      </div>
      <p class="meta">${esc(item.meaning)} · ${esc(stageName(item.stage))} · ${esc(item.addedOn)}</p>
      ${item.example ? `<p class="example" lang="en">${esc(item.example)}</p>` : ""}
      <div class="actions">
        <button type="button" data-action="toggle-vocab" data-id="${esc(item.id)}">${item.status === "known" ? "改回在学" : "标为认识"}</button>
        <button type="button" data-action="edit" data-kind="vocabulary" data-id="${esc(item.id)}">${open ? "收起" : "修改"}</button>
        <button type="button" class="danger" data-action="delete-vocab" data-id="${esc(item.id)}">删除</button>
      </div>
      ${vocabForm(item)}
    </article>`;
}

function practicePanel() {
  return `
    <section class="card">
      <h2>记一次练习</h2>
      <form data-form="add-practice" autocomplete="off">
        <div class="fields">
          ${field("日期", inputHtml({ type: "date", name: "date", value: today(), required: true }))}
          ${field("类型", selectHtml("kind", kinds.map((kind) => ({ value: kind.id, label: kind.label })), "listening"))}
          ${field("分钟", inputHtml({ type: "number", name: "minutes", placeholder: "例如 25", min: 0, max: limit("minutes"), required: true }))}
          ${field("阶段", selectHtml("stage", stageOptions(), progress.stage))}
          ${field("备注", textareaHtml("note", "", limit("note"), "做了什么、感觉如何（可选）"), true)}
        </div>
        <div class="form-actions"><button type="submit" class="primary">添加练习</button></div>
      </form>
    </section>
    <section class="card list">
      <h2>练习记录</h2>
      ${progress.practice.length ? itemList(progress.practice.slice().sort(dateDesc((item) => item.date)).map(practiceItem)) : `<p class="empty">还没有练习记录。</p>`}
    </section>`;
}

function practiceForm(existing) {
  if (!existing || editing?.type !== "practice" || editing.id !== existing.id) return "";
  return `
    <form class="edit-form" data-form="edit-practice" data-id="${esc(existing.id)}" autocomplete="off">
      <div class="fields">
        ${field("日期", inputHtml({ type: "date", name: "date", value: existing.date, required: true }))}
        ${field("类型", selectHtml("kind", kinds.map((kind) => ({ value: kind.id, label: kind.label })), existing.kind))}
        ${field("分钟", inputHtml({ type: "number", name: "minutes", value: existing.minutes, min: 0, max: limit("minutes"), required: true }))}
        ${field("阶段", selectHtml("stage", stageOptions(), existing.stage))}
        ${field("备注", textareaHtml("note", existing.note, limit("note"), "可选"), true)}
      </div>
      <div class="form-actions"><button type="submit" class="primary">保存修改</button></div>
    </form>`;
}

function practiceItem(item) {
  const open = editing?.type === "practice" && editing.id === item.id;
  return `
    <article class="item">
      <div class="item-head">
        <h3>${esc(item.date)} · ${esc(kindName(item.kind))} · ${esc(item.minutes)} 分钟</h3>
      </div>
      <p class="meta">${esc(stageName(item.stage))}</p>
      ${item.note ? `<p class="note">${esc(item.note)}</p>` : ""}
      <div class="actions">
        <button type="button" data-action="edit" data-kind="practice" data-id="${esc(item.id)}">${open ? "收起" : "修改"}</button>
        <button type="button" class="danger" data-action="delete-practice" data-id="${esc(item.id)}">删除</button>
      </div>
      ${practiceForm(item)}
    </article>`;
}

async function commit(next, okMessage) {
  if (saving) return false;
  saving = true;
  document.body.classList.add("is-saving");
  setStatus("idle", "正在写入 data/progress.json…");
  try {
    const response = await fetch("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    });
    let body = {};
    try {
      body = await response.json();
    } catch {
      body = {};
    }
    if (!response.ok) {
      setStatus("bad", body.error || "没有写入文件");
      return false;
    }
    progress = body.progress;
    editing = null;
    status = { type: "ok", text: okMessage };
    render();
    return true;
  } catch {
    setStatus("bad", "没连上本地服务，进度还没写入文件");
    return false;
  } finally {
    saving = false;
    document.body.classList.remove("is-saving");
  }
}

function mustDate(value, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label}需要选一个日期`);
  return value;
}

function onClick(event) {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || saving) return;
  const action = button.dataset.action;
  if (!action) return;
  if (action === "tab") {
    tab = button.dataset.tab;
    render();
    return;
  }
  if (action === "edit") {
    const next = { type: button.dataset.kind, id: button.dataset.id };
    editing = editing && editing.type === next.type && editing.id === next.id ? null : next;
    render();
    return;
  }
  if (action === "set-stage") {
    const stage = button.dataset.stage;
    if (!stage || stage === progress.stage) return;
    const next = cloneProgress();
    next.stage = stage;
    const name = stageName(stage);
    commit(next, `当前阶段已改为「${name}」，并写入 data/progress.json`);
    return;
  }
  if (action === "toggle-lesson") toggleLesson(button.dataset.id);
  if (action === "delete-lesson") deleteLesson(button.dataset.id);
  if (action === "toggle-vocab") toggleVocab(button.dataset.id);
  if (action === "delete-vocab") deleteVocab(button.dataset.id);
  if (action === "delete-practice") deletePractice(button.dataset.id);
}

function toggleLesson(id) {
  const next = cloneProgress();
  const lesson = next.lessons.find((item) => item.id === id);
  if (!lesson) return;
  if (lesson.status === "done") {
    lesson.status = "planned";
    lesson.completedOn = null;
    commit(next, "已改回计划中，并写入 data/progress.json");
    return;
  }
  lesson.status = "done";
  lesson.completedOn = today();
  commit(next, "已标为完成，并写入 data/progress.json");
}

function deleteLesson(id) {
  const lesson = progress.lessons.find((item) => item.id === id);
  if (!lesson) return;
  if (!window.confirm(`删除课程「${lesson.title}」？确定后会从 data/progress.json 里去掉。`)) return;
  const next = cloneProgress();
  next.lessons = next.lessons.filter((item) => item.id !== id);
  commit(next, "这节课已从 data/progress.json 删除");
}

function toggleVocab(id) {
  const next = cloneProgress();
  const item = next.vocabulary.find((word) => word.id === id);
  if (!item) return;
  const known = item.status !== "known";
  item.status = known ? "known" : "learning";
  commit(next, known ? "已标为认识，并写入 data/progress.json" : "已改回在学，并写入 data/progress.json");
}

function deleteVocab(id) {
  const item = progress.vocabulary.find((word) => word.id === id);
  if (!item) return;
  if (!window.confirm(`删除单词「${item.word}」？确定后会从 data/progress.json 里去掉。`)) return;
  const next = cloneProgress();
  next.vocabulary = next.vocabulary.filter((word) => word.id !== id);
  commit(next, "这个单词已从 data/progress.json 删除");
}

function deletePractice(id) {
  const item = progress.practice.find((entry) => entry.id === id);
  if (!item) return;
  if (!window.confirm("删除这条练习记录？确定后会从 data/progress.json 里去掉。")) return;
  const next = cloneProgress();
  next.practice = next.practice.filter((entry) => entry.id !== id);
  commit(next, "这条练习已从 data/progress.json 删除");
}

function onSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (saving) return;
  try {
    const kind = form.dataset.form;
    if (kind === "goal") return saveGoal(form);
    if (kind === "add-lesson") return addLesson(form);
    if (kind === "edit-lesson") return editLesson(form);
    if (kind === "add-vocab") return addVocab(form);
    if (kind === "edit-vocab") return editVocab(form);
    if (kind === "add-practice") return addPractice(form);
    if (kind === "edit-practice") return editPractice(form);
  } catch (error) {
    setStatus("bad", error.message);
  }
}

function saveGoal(form) {
  const testDate = formValue(form, "testDate");
  const rawScore = formValue(form, "targetScore");
  if (testDate) mustDate(testDate, "考试日期");
  let targetScore = null;
  if (rawScore !== "") {
    targetScore = Number(rawScore);
    if (!Number.isInteger(targetScore) || targetScore < 0 || targetScore > limit("score")) {
      throw new Error("目标分需要是 0 到 120 的整数，或留空");
    }
  }
  const next = cloneProgress();
  next.goal = { exam: progress.goal.exam || "TOEFL", testDate: testDate || null, targetScore };
  commit(next, "考试目标已写入 data/progress.json");
}

function addLesson(form) {
  const title = formValue(form, "title");
  if (!title) throw new Error("课程标题不能为空");
  const date = mustDate(formValue(form, "date"), "日期");
  const statusName = formValue(form, "status") === "done" ? "done" : "planned";
  const next = cloneProgress();
  next.lessons.push({
    id: newId("les"),
    title,
    note: formValue(form, "note"),
    stage: formValue(form, "stage") || progress.stage,
    status: statusName,
    addedOn: date,
    completedOn: statusName === "done" ? date : null,
  });
  commit(next, "课程已写入 data/progress.json");
}

function editLesson(form) {
  const next = cloneProgress();
  const lesson = next.lessons.find((item) => item.id === form.dataset.id);
  if (!lesson) return;
  const title = formValue(form, "title");
  if (!title) throw new Error("课程标题不能为空");
  lesson.title = title;
  lesson.note = formValue(form, "note");
  lesson.stage = formValue(form, "stage") || lesson.stage;
  if (lesson.status === "done") lesson.completedOn = mustDate(formValue(form, "completedOn"), "完成日期");
  commit(next, "课程修改已写入 data/progress.json");
}

function addVocab(form) {
  const word = formValue(form, "word");
  const meaning = formValue(form, "meaning");
  if (!word || !meaning) throw new Error("单词和意思都要填");
  const next = cloneProgress();
  next.vocabulary.push({
    id: newId("voc"),
    word,
    meaning,
    example: formValue(form, "example"),
    stage: formValue(form, "stage") || progress.stage,
    status: "learning",
    addedOn: today(),
  });
  commit(next, "单词已写入 data/progress.json");
}

function editVocab(form) {
  const next = cloneProgress();
  const item = next.vocabulary.find((word) => word.id === form.dataset.id);
  if (!item) return;
  const word = formValue(form, "word");
  const meaning = formValue(form, "meaning");
  if (!word || !meaning) throw new Error("单词和意思都要填");
  item.word = word;
  item.meaning = meaning;
  item.example = formValue(form, "example");
  item.stage = formValue(form, "stage") || item.stage;
  commit(next, "单词修改已写入 data/progress.json");
}

function readMinutes(form) {
  const raw = formValue(form, "minutes");
  if (raw === "") throw new Error("请填写分钟数");
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > limit("minutes")) {
    throw new Error(`分钟数需要是 0 到 ${limit("minutes")} 的整数`);
  }
  return minutes;
}

function addPractice(form) {
  const next = cloneProgress();
  next.practice.push({
    id: newId("pra"),
    date: mustDate(formValue(form, "date"), "日期"),
    kind: formValue(form, "kind") || "mixed",
    minutes: readMinutes(form),
    note: formValue(form, "note"),
    stage: formValue(form, "stage") || progress.stage,
  });
  commit(next, "练习已写入 data/progress.json");
}

function editPractice(form) {
  const next = cloneProgress();
  const item = next.practice.find((entry) => entry.id === form.dataset.id);
  if (!item) return;
  item.date = mustDate(formValue(form, "date"), "日期");
  item.kind = formValue(form, "kind") || item.kind;
  item.minutes = readMinutes(form);
  item.note = formValue(form, "note");
  item.stage = formValue(form, "stage") || item.stage;
  commit(next, "练习修改已写入 data/progress.json");
}

function onInput(event) {
  const target = event.target;
  if (!(target instanceof Element) || target.id !== "vocab-query") return;
  vocabQuery = target.value;
  const list = document.querySelector("#vocab-list");
  if (list) list.innerHTML = vocabListHtml();
}

document.body.addEventListener("click", onClick);
document.body.addEventListener("submit", onSubmit);
document.body.addEventListener("input", onInput);

load().then(render).catch((error) => showFatal(error.message));
