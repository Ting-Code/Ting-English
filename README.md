# Ting-English

这个仓库只有两样东西：学习计划，和用 git 同步的进度。

学习计划是仓库根目录里的两份普通文件，内容相同，不需要专门的软件：

- [toefl-study-plan.md](toefl-study-plan.md)：Markdown。用任何文本编辑器打开，GitHub 上也能直接看。
- [toefl-study-plan.html](toefl-study-plan.html)：HTML。用任何浏览器打开，在资源管理器里双击也行。

进度在 [data/progress.json](data/progress.json)。改这个文件，然后 commit、push。另一台电脑 pull 之后，看到的是同一份记录。不要把进度只写在浏览器或别的笔记里。

计划的顺序是：先打日常英语底子，再进学术英语和新闻，最后练托福题型。考试日期和目标分都还没定。怎么练，以那两份计划文件为准。

## 第一次在一台电脑上使用

需要已经安装 [Git](https://git-scm.com/)。建议放在 `D:\project\ting\Ting-English`，和 Ting-Tools 并排。两个项目互不影响。

```powershell
cd D:\project\ting
git clone https://github.com/Ting-Code/Ting-English.git
cd Ting-English
git config user.name "Ting"
git config user.email "1127163160@qq.com"
```

上面的 `git config` 只作用于这个仓库。

然后用编辑器打开 `toefl-study-plan.md`，或用浏览器打开 `toefl-study-plan.html`。

## 记下一次学习

用编辑器打开 `data/progress.json`，按下面的字段加上一条记录，保存为 UTF-8。

```powershell
git add data/progress.json
git commit -m "log: what I studied"
git push
```

`stage` 用这三个值：

| 值 | 对应计划 |
| --- | --- |
| `foundations` | 打底 |
| `academic` | 学术英语和新闻 |
| `toefl` | 托福题型 |

课程 `status` 是 `planned` 或 `done`。单词 `status` 是 `learning` 或 `known`。练习 `kind` 是 `listening`、`speaking`、`reading`、`writing`、`vocabulary`、`grammar`、`mixed`。日期写成 `YYYY-MM-DD`。每条 `id` 在自己那一类里不能重复，只用字母、数字、下划线和短横线。`testDate` 和 `targetScore` 还没定就保持 `null`。

下面是格式示例，不是当前进度。当前进度以仓库里的 `data/progress.json` 为准。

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

## 另一台已经克隆过的电脑

先 pull，再改文件，避免两边同时改同一个进度。

```powershell
cd D:\project\ting\Ting-English
git pull
```

看完计划、改完 `data/progress.json` 之后，同样是 `git add data/progress.json`、commit、push。

如果 pull 或 push 时 `data/progress.json` 冲突了：

1. 打开这个文件，搜 `<<<<<<<`。
2. 两边的课程、单词、练习都留着，删掉 `<<<<<<<`、`=======`、`>>>>>>>`。
3. 确认文件仍是合法的 JSON，再 commit、push。

不要用其中一边直接覆盖另一边，除非你确定另一边没有要留的记录。

## 文件

- [toefl-study-plan.md](toefl-study-plan.md)：正式学习计划，任何编辑器都能开
- [toefl-study-plan.html](toefl-study-plan.html)：同一份学习计划，任何浏览器都能开
- [data/progress.json](data/progress.json)：进度，跟着 git 走
