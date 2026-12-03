// 学习顺序：通用英语基础 → 学术英语 → 托福题型。
// 改阶段文案时，请同步 README 里的说明。

export class ProgressError extends Error {
  constructor(message) {
    super(message);
    this.name = "ProgressError";
  }
}

export const VERSION = 1;

export const LIMITS = {
  id: 80,
  title: 200,
  note: 2000,
  word: 80,
  meaning: 200,
  example: 300,
  exam: 40,
  minutes: 1440,
  score: 120,
};

export const STAGES = [
  {
    id: "foundations",
    order: 1,
    title: "通用英语基础",
    english: "General English foundations",
    focus: "发音、高频词、日常句型、基础语法。",
  },
  {
    id: "academic",
    order: 2,
    title: "学术英语",
    english: "Academic English",
    focus: "课程、阅读和写作里的学术表达。",
  },
  {
    id: "toefl",
    order: 3,
    title: "托福题型",
    english: "TOEFL question types",
    focus: "阅读、听力、口语、写作的题型。日期和目标分未定，不必赶。",
  },
];

export const PRACTICE_KINDS = [
  { id: "listening", label: "听力" },
  { id: "speaking", label: "口语" },
  { id: "reading", label: "阅读" },
  { id: "writing", label: "写作" },
  { id: "vocabulary", label: "单词" },
  { id: "grammar", label: "语法" },
  { id: "mixed", label: "综合" },
];

const STAGE_IDS = new Set(STAGES.map((stage) => stage.id));
const KIND_IDS = new Set(PRACTICE_KINDS.map((kind) => kind.id));

function bad(message) {
  throw new ProgressError(message);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function requireText(value, label, max, { singleLine }) {
  if (typeof value !== "string") bad(`${label}需要是文字`);
  let text = cleanText(value).trim();
  if (singleLine) text = text.replace(/\s+/g, " ");
  if (!text) bad(`${label}不能为空`);
  if (text.length > max) bad(`${label}太长了（最多 ${max} 个字符）`);
  return text;
}

function optionalText(value, label, max, options) {
  if (value === undefined || value === null || value === "") return "";
  return requireText(value, label, max, options);
}

function requireId(value, label) {
  if (typeof value !== "string") bad(`${label}的 id 无效`);
  const id = value.trim();
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    bad(`${label}的 id 只能用字母、数字、下划线和短横线`);
  }
  return id;
}

function claimId(seen, id, label) {
  if (seen.has(id)) bad(`${label}的 id 重复了：${id}`);
  seen.add(id);
  return id;
}

function requireDate(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    bad(`${label}需要是 YYYY-MM-DD`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    bad(`${label}不是有效日期`);
  }
  return value;
}

function requireStage(value, label) {
  if (typeof value !== "string" || !STAGE_IDS.has(value)) {
    bad(`${label}需要是 foundations、academic 或 toefl`);
  }
  return value;
}

function requireKind(value, label) {
  if (typeof value !== "string" || !KIND_IDS.has(value)) {
    bad(`${label}需要是 listening、speaking、reading、writing、vocabulary、grammar 或 mixed`);
  }
  return value;
}

function requireInteger(value, label, min, max) {
  if (typeof value === "boolean" || value === null || value === undefined || value === "") {
    bad(label);
  }
  const number = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(number) || number < min || number > max) bad(label);
  return number;
}

function optionalScore(value) {
  if (value === undefined || value === null || value === "") return null;
  return requireInteger(value, "目标分需要是 0 到 120 的整数，留空表示还没定", 0, LIMITS.score);
}

function normalizeUpdatedAt(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    bad("updatedAt 不是有效时间");
  }
  return new Date(value).toISOString();
}

export function emptyProgress() {
  return {
    version: VERSION,
    updatedAt: null,
    stage: "foundations",
    goal: {
      exam: "TOEFL",
      testDate: null,
      targetScore: null,
    },
    lessons: [],
    vocabulary: [],
    practice: [],
  };
}

export function catalog() {
  return {
    stages: STAGES.map((stage) => ({ ...stage })),
    practiceKinds: PRACTICE_KINDS.map((kind) => ({ ...kind })),
    limits: { ...LIMITS },
  };
}

function row(kind, index) {
  return `第 ${index + 1} 条${kind}`;
}

export function normalize(input) {
  if (!isPlainObject(input)) bad("进度需要是一个 JSON 对象");
  if (input.version !== undefined && input.version !== VERSION) {
    bad(`不认识的版本 ${input.version}，这个程序只读取版本 ${VERSION}`);
  }
  if (input.stage === undefined) bad("缺少当前阶段 stage");
  const stage = requireStage(input.stage, "当前阶段");

  const goalIn = input.goal === undefined ? {} : input.goal;
  if (!isPlainObject(goalIn)) bad("goal 需要是对象");
  const exam =
    goalIn.exam === undefined || goalIn.exam === null || goalIn.exam === ""
      ? "TOEFL"
      : requireText(goalIn.exam, "考试名称", LIMITS.exam, { singleLine: true });
  const testDate =
    goalIn.testDate === undefined || goalIn.testDate === null || goalIn.testDate === ""
      ? null
      : requireDate(goalIn.testDate, "考试日期");
  const targetScore = optionalScore(goalIn.targetScore);

  if (!Array.isArray(input.lessons)) bad("lessons 需要是数组");
  if (!Array.isArray(input.vocabulary)) bad("vocabulary 需要是数组");
  if (!Array.isArray(input.practice)) bad("practice 需要是数组");
  if (input.lessons.length > 5000 || input.vocabulary.length > 5000 || input.practice.length > 5000) {
    bad("记录太多了（每一类最多 5000 条）");
  }

  const lessonIds = new Set();
  const lessons = input.lessons.map((item, index) => {
    const label = row("课程", index);
    if (!isPlainObject(item)) bad(`${label}格式不对`);
    if (item.status !== "planned" && item.status !== "done") {
      bad(`${label}的状态需要是 planned 或 done`);
    }
    const addedOn = requireDate(item.addedOn, `${label}的添加日期`);
    const completedOn =
      item.status === "done"
        ? requireDate(
            item.completedOn == null || item.completedOn === "" ? addedOn : item.completedOn,
            `${label}的完成日期`,
          )
        : null;
    const itemStage =
      item.stage == null || item.stage === "" ? stage : requireStage(item.stage, `${label}的阶段`);
    return {
      id: claimId(lessonIds, requireId(item.id, label), label),
      title: requireText(item.title, `${label}的标题`, LIMITS.title, { singleLine: true }),
      note: optionalText(item.note, `${label}的备注`, LIMITS.note, { singleLine: false }),
      stage: itemStage,
      status: item.status,
      addedOn,
      completedOn,
    };
  });

  const vocabIds = new Set();
  const vocabulary = input.vocabulary.map((item, index) => {
    const label = row("单词", index);
    if (!isPlainObject(item)) bad(`${label}格式不对`);
    if (item.status !== "learning" && item.status !== "known") {
      bad(`${label}的状态需要是 learning 或 known`);
    }
    const itemStage =
      item.stage == null || item.stage === "" ? stage : requireStage(item.stage, `${label}的阶段`);
    return {
      id: claimId(vocabIds, requireId(item.id, label), label),
      word: requireText(item.word, `${label}的单词`, LIMITS.word, { singleLine: true }),
      meaning: requireText(item.meaning, `${label}的意思`, LIMITS.meaning, { singleLine: true }),
      example: optionalText(item.example, `${label}的例句`, LIMITS.example, { singleLine: true }),
      stage: itemStage,
      status: item.status,
      addedOn: requireDate(item.addedOn, `${label}的添加日期`),
    };
  });

  const practiceIds = new Set();
  const practice = input.practice.map((item, index) => {
    const label = row("练习", index);
    if (!isPlainObject(item)) bad(`${label}格式不对`);
    const itemStage =
      item.stage == null || item.stage === "" ? stage : requireStage(item.stage, `${label}的阶段`);
    return {
      id: claimId(practiceIds, requireId(item.id, label), label),
      date: requireDate(item.date, `${label}的日期`),
      kind: requireKind(item.kind, `${label}的类型`),
      minutes: requireInteger(item.minutes, `${label}的分钟数需要是 0 到 ${LIMITS.minutes} 的整数`, 0, LIMITS.minutes),
      note: optionalText(item.note, `${label}的备注`, LIMITS.note, { singleLine: false }),
      stage: itemStage,
    };
  });

  return {
    version: VERSION,
    updatedAt: normalizeUpdatedAt(input.updatedAt),
    stage,
    goal: { exam, testDate, targetScore },
    lessons,
    vocabulary,
    practice,
  };
}

export function serialize(progress) {
  return `${JSON.stringify(progress, null, 2)}\n`;
}

export function summaryLines(progress) {
  const stage = STAGES.find((item) => item.id === progress.stage);
  const done = progress.lessons.filter((item) => item.status === "done").length;
  const known = progress.vocabulary.filter((item) => item.status === "known").length;
  const minutes = progress.practice.reduce((sum, item) => sum + item.minutes, 0);
  return [
    `阶段：${stage ? stage.title : progress.stage}（${progress.stage}）`,
    `课程：${progress.lessons.length} 条（完成 ${done}）`,
    `单词：${progress.vocabulary.length} 条（认识 ${known}）`,
    `练习：${progress.practice.length} 条，共 ${minutes} 分钟`,
    `考试日期：${progress.goal.testDate ?? "未定"}`,
    `目标分：${progress.goal.targetScore === null ? "未定" : String(progress.goal.targetScore)}`,
  ];
}
