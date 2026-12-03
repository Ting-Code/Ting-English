import path from "node:path";
import { summaryLines } from "./lib/progress.js";
import { defaultDataFile, readProgress } from "./lib/store.js";

const file = process.argv[2] ? path.resolve(process.argv[2]) : defaultDataFile;

try {
  const progress = await readProgress(file);
  console.log(`Ting-English 进度正常（${path.basename(file)}）`);
  for (const line of summaryLines(progress)) console.log(line);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
