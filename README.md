# Ting-English

用 git 在几台电脑之间同步英语学习进度。网页只是编辑器，真正的记录是仓库里的 `data/progress.json`。换一台电脑后 pull 下来，看到的是同一份进度。

当前计划按这个顺序走：先打通用英语基础，再学学术英语，然后练托福题型。考试日期和目标分都还没定，可以先空着。正式大纲是仓库根目录里的两份普通文件，不需要专门的软件才能打开：

- [toefl-study-plan.md](toefl-study-plan.md)：Markdown。用任何文本编辑器打开，GitHub 上也能直接看。
- [toefl-study-plan.html](toefl-study-plan.html)：HTML。用任何浏览器打开，也可以在资源管理器里双击。

这两份是同一份学习计划。进度记录仍在 `data/progress.json`，和计划分开保存。

不需要 `npm install`。这个项目没有第三方依赖。

## 每天四步

在仓库目录里：

```powershell
git pull
npm start
```

浏览器打开 `http://127.0.0.1:4173`（`npm start` 会试着自己打开）。记下课程、单词或练习，看到「已写入 data/progress.json」之后：

```powershell
git add data/progress.json
git commit -m "log: what I studied"
git push
```

另一台电脑下次开始前先 `git pull`。进度不要另存在浏览器或别的笔记里再抄进来，这个 JSON 文件就是进度本身。

## 这个仓库记什么

- 当前阶段：`foundations`（通用英语基础）、`academic`（学术英语）、`toefl`（托福题型）
- 课程：计划中或已完成
- 单词：在学或已认识
- 练习：听力、口语、阅读、写作、单词、语法、综合，加上日期和分钟数
- 考试日期和目标分：还没定就留空。托福目标分如果以后要填，范围是 0 到 120

## 第一次在一台电脑上使用

需要已经安装 [Git](https://git-scm.com/) 和 [Node.js 18](https://nodejs.org/) 或更新版本。

建议把仓库放在 `D:\project\ting\Ting-English`，和 Ting-Tools 并排。两个项目互不影响，不用改 Ting-Tools。

```powershell
cd D:\project\ting
git clone https://github.com/Ting-Code/Ting-English.git
cd Ting-English
git config user.name "Ting"
git config user.email "1127163160@qq.com"
npm start
```

上面的 `git config` 只作用于这个仓库，不会改电脑上其他项目的提交姓名。

然后在网页里记第一条进度，确认页面写明已经写入文件，再：

```powershell
git status
git add data/progress.json
git commit -m "log: first study note"
git push
```

`git status` 里正常只会看到 `data/progress.json`。页面代码不用一起提交，除非你正在改页面。

## 这台电脑已经克隆过

```powershell
cd D:\project\ting\Ting-English
git pull
npm start
```

先 pull，再改进度。改完同样是 `git add data/progress.json`、commit、push。

如果 `npm start` 说端口被占用，换一个端口：

```powershell
$env:PORT = "4180"
npm start
```

然后打开 `http://127.0.0.1:4180`。Git Bash 里用 `PORT=4180 npm start`。

这个小服务只监听本机 `127.0.0.1`，用来把网页上的修改写进仓库文件。同一台电脑上的浏览器可以打开，局域网里的其他设备打不开。

## 两台电脑改到了同一个文件

不要在两台电脑上同时改完再各自 push。开始学之前先 pull。

如果 pull 或 push 时 `data/progress.json` 冲突了：

1. 打开 `data/progress.json`，搜 `<<<<<<<`。
2. 两边的课程、单词、练习都留着，删掉 `<<<<<<<`、`=======`、`>>>>>>>` 这些标记。
3. 运行 `npm run check`。它会告诉你文件还能不能用。
4. 检查通过后，再 commit、push。

不要用其中一边直接覆盖另一边，除非你确定另一边没有要留的记录。

## 不打开网页也可以

直接编辑 `data/progress.json`，保存为 UTF-8。然后：

```powershell
npm run check
git add data/progress.json
git commit -m "log: edited the progress file"
git push
```

网页开着的时候不要同时手改这个文件。网页保存时会用它打开时读到的内容写回文件。要手改的话，先刷新网页，或者先关掉页面。手改之后如果还要再用网页，先刷新。

下面是格式示例，不是当前进度。当前进度从空记录开始。

```json
{
  "version": 1,
  "updatedAt": "2026-12-03T08:00:00.000Z",
  "stage": "foundations",
  "goal": {
    "exam": "TOEFL",
    "testDate": null,
    "targetScore": null
  },
  "lessons": [
    {
      "id": "les_greeting",
      "title": "日常问候",
      "note": "hello / how are you 已能开口",
      "stage": "foundations",
      "status": "done",
      "addedOn": "2026-12-03",
      "completedOn": "2026-12-03"
    }
  ],
  "vocabulary": [
    {
      "id": "voc_achieve",
      "word": "achieve",
      "meaning": "实现，达到",
      "example": "She achieved her goal.",
      "stage": "foundations",
      "status": "learning",
      "addedOn": "2026-12-03"
    }
  ],
  "practice": [
    {
      "id": "pra_listen",
      "date": "2026-12-03",
      "kind": "listening",
      "minutes": 15,
      "note": "慢速对话，第一遍看字幕，第二遍不看",
      "stage": "foundations"
    }
  ]
}
```

课程 `status` 是 `planned` 或 `done`。单词 `status` 是 `learning` 或 `known`。练习 `kind` 是 `listening`、`speaking`、`reading`、`writing`、`vocabulary`、`grammar`、`mixed`。每条 `id` 在自己那一类里不能重复，只用字母、数字、下划线和短横线。日期写成 `YYYY-MM-DD`。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm start` | 打开本机页面，并把修改写进 `data/progress.json` |
| `node server.js` | 和 `npm start` 一样 |
| `npm run check` | 检查进度文件能不能读 |
| `npm test` | 跑自带测试 |

页面打不开时，确认地址是 `http://127.0.0.1:4173`，不是直接双击 `public/index.html`。直接打开文件时，浏览器没有地方可写仓库里的 JSON。

## 文件

- [toefl-study-plan.md](toefl-study-plan.md)：正式学习计划，Markdown，任何编辑器都能开
- [toefl-study-plan.html](toefl-study-plan.html)：同一份学习计划，HTML，任何浏览器都能开
- `data/progress.json`：进度。会跟着 git 走的就是它
- `server.js`：本机小服务
- `public/`：记进度的页面
- `check.js`：检查进度文件

学习计划写在上面的 Markdown 和 HTML 里。记进度的页面不排课，也不连词典或报名网站。它只把学过的内容留下来，并用 git 同步。
