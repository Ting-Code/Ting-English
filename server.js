import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { ProgressError, catalog, emptyProgress } from "./lib/progress.js";
import { defaultDataFile, readProgress, writeProgress } from "./lib/store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const publicDir = path.join(root, "public");
const HOST = "127.0.0.1";
const BODY_LIMIT = 1_000_000;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function sendText(res, status, text) {
  res.writeHead(status, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        const error = new ProgressError("进度内容太大");
        error.status = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function payloadFrom(input) {
  if (isPlainObject(input) && isPlainObject(input.progress)) return input.progress;
  return input;
}

function resolveStatic(pathname) {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const full = path.resolve(publicDir, rel);
  const relative = path.relative(publicDir, full);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return full;
}

async function readSavedProgress(dataFile) {
  try {
    return await readProgress(dataFile);
  } catch (error) {
    if (error && error.code === "ENOENT") return emptyProgress();
    throw error;
  }
}

async function handle(req, res, dataFile) {
  const url = new URL(req.url || "/", `http://${HOST}`);
  if (url.pathname === "/api/progress") {
    if (req.method === "GET") {
      const progress = await readSavedProgress(dataFile);
      return sendJson(res, 200, { progress, ...catalog() });
    }
    if (req.method === "PUT") {
      const text = await readBody(req);
      let input;
      try {
        input = JSON.parse(text || "");
      } catch {
        return sendJson(res, 400, { error: "请求不是合法的 JSON" });
      }
      const progress = await writeProgress(dataFile, payloadFrom(input));
      console.log(
        `已保存 ${path.basename(dataFile)}（${progress.stage}，课程 ${progress.lessons.length}，单词 ${progress.vocabulary.length}，练习 ${progress.practice.length}）`,
      );
      return sendJson(res, 200, { progress, ...catalog() });
    }
    res.setHeader("allow", "GET, PUT");
    return sendJson(res, 405, { error: "只支持读取和保存进度" });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendText(res, 405, "找不到页面");
  }

  const filePath = resolveStatic(url.pathname);
  if (!filePath) return sendText(res, 404, "找不到页面");
  const type = TYPES[path.extname(filePath).toLowerCase()];
  if (!type) return sendText(res, 404, "找不到页面");

  let data;
  try {
    data = await readFile(filePath);
  } catch (error) {
    if (error && (error.code === "ENOENT" || error.code === "EISDIR")) {
      return sendText(res, 404, "找不到页面");
    }
    throw error;
  }
  res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
  res.end(req.method === "HEAD" ? undefined : data);
}

export function createApp({ dataFile = defaultDataFile } = {}) {
  return createServer((req, res) => {
    handle(req, res, dataFile).catch((error) => {
      if (error instanceof ProgressError || error?.status === 413) {
        const status = error.status || 400;
        sendJson(res, status, { error: error.message });
        return;
      }
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: "服务出错了，进度文件没有被改写" });
    });
  });
}

function openBrowser(url) {
  if (process.env.NO_OPEN === "1") return;
  let command = "xdg-open";
  let args = [url];
  if (process.platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    command = "open";
    args = [url];
  }
  const child = spawn(command, args, { stdio: "ignore", detached: true, windowsHide: true });
  child.on("error", () => {});
  child.unref();
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isMain()) {
  const port = Number(process.env.PORT || 4173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("PORT 需要是 1 到 65535 的数字");
    process.exit(1);
  }
  const server = createApp();
  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`端口 ${port} 已被占用。可以换一个，例如：PORT=4180 npm start`);
      process.exit(1);
    }
    console.error(error);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}`;
    console.log(`Ting-English 已启动：${url}`);
    console.log("进度写入 data/progress.json。改完请 git commit 并 git push。");
    console.log("按 Ctrl+C 停止。");
    openBrowser(url);
  });
}
