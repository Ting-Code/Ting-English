import { readFile, writeFile, mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ProgressError, normalize, serialize } from "./progress.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const defaultDataFile = path.join(root, "data", "progress.json");

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseProgress(text, file = "progress.json") {
  let parsed;
  try {
    parsed = JSON.parse(stripBom(text));
  } catch {
    throw new ProgressError(`${path.basename(file)} 不是合法的 JSON`);
  }
  try {
    return normalize(parsed);
  } catch (error) {
    if (error instanceof ProgressError) {
      throw new ProgressError(`${path.basename(file)}：${error.message}`);
    }
    throw error;
  }
}

export async function readProgress(file) {
  const text = await readFile(file, "utf8");
  return parseProgress(text, file);
}

export async function writeProgress(file, input, now = new Date()) {
  const progress = normalize(input);
  const when = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(when.getTime())) throw new ProgressError("保存时间无效");
  progress.updatedAt = when.toISOString();
  const text = serialize(progress);
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await writeFile(tmp, text, "utf8");
    try {
      await rename(tmp, file);
    } catch (error) {
      // Windows 不允许把临时文件直接改名覆盖已有文件。
      if (error.code !== "EEXIST" && error.code !== "EPERM") throw error;
      await writeFile(file, text, "utf8");
      await rm(tmp, { force: true });
    }
  } catch (error) {
    await rm(tmp, { force: true });
    throw error;
  }
  return progress;
}
