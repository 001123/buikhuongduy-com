---
title: "Claude Code trong codebase lớn: đem bài của Anthropic soi vào repo của mình"
seoTitle: "Claude Code trong codebase lớn: soi vào repo thật"
description: "Anthropic vừa viết về cách Claude Code chạy trong codebase lớn: agent tự tìm code thay vì dùng index, và harness (CLAUDE.md, hooks, skills, MCP, LSP, subagent) quan trọng ngang model. Mình đem từng ý soi vào hai repo thật của mình: trang này và extension KD Code."
pubDate: 2026-12-05T00:30:00+07:00
category: ai
tags: [ai, agents, claude-code, developer-experience]
---

:::tldr
- Bài gốc: [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start) của Anthropic (14/5/2026). Hai ý chính: Claude Code **tự đi tìm code** bằng `grep` và đọc file thay vì dựa vào một index dựng sẵn, và **harness quanh model** quyết định kết quả nhiều như chính model.
- Harness gồm CLAUDE.md, hooks, skills, plugins, MCP, cộng thêm LSP và subagent. Thứ tự dựng quan trọng: file ngữ cảnh trước, rồi mới tới phần còn lại.
- Soi vào repo của mình: cả hai đều có **file ngữ cảnh** (`AGENTS.md`), KD Code có **skill cài qua lockfile**, nhưng **chưa repo nào có hook**. Kiểm tra cứng đang nằm hết ở CI.
- Ví dụ rõ nhất cho LSP: trong KD Code, `grep` tìm `t(` ra **895 chỗ trong 79 file**, mà đó là hai hàm `t` khác nhau. Language server phân biệt được, `grep` thì không.
- Việc mình sẽ làm sau bài này: thêm hook cho hai luật hay bị quên, chuyển phần văn phong blog ra skill, và đặt lịch dọn file ngữ cảnh 3 tháng một lần.
:::

Hồi tháng 5, Anthropic đăng bài [How Claude Code works in large codebases: Best practices and where to start](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start). Bài viết cho đội kỹ sư ở doanh nghiệp: monorepo hàng triệu dòng, hệ thống legacy vài chục năm, hàng nghìn dev.

Repo của mình nhỏ hơn nhiều. KD Code có 154 file TypeScript, khoảng 33 nghìn dòng trong `src/`. Trang này còn nhỏ hơn. Nhưng mình đọc xong thấy gần như mọi ý đều áp được, vì vấn đề gốc giống nhau: agent chỉ làm tốt khi tìm đúng ngữ cảnh, và ngữ cảnh đó phải do mình chuẩn bị.

Nên bài này không tóm tắt lại bài gốc. Mình lấy từng ý, soi vào hai repo thật, ghi lại cái đã có, cái còn thiếu, và cái mình định sửa.

## Agent tự tìm code, không cần index

Nhiều công cụ AI coding dùng RAG: nhúng (embed) cả codebase thành vector, lúc hỏi thì lấy ra vài đoạn gần nhất. Bài gốc chỉ ra điểm yếu: với đội đông người, pipeline embedding không đuổi kịp tốc độ commit. Index trả về một hàm đã đổi tên hai tuần trước, hoặc một module vừa bị xoá, mà không báo gì.

Claude Code làm theo kiểu một kỹ sư: duyệt thư mục, đọc file, `grep`, đi theo import. Nó chạy trên máy dev, đọc code đang có trên đĩa. Không có index nào để cũ.

Mình thấy rõ lợi ích này ở KD Code. Repo dùng release-please, mỗi PR `feat`/`fix` là một bản phát hành mới, và agent viết phần lớn code. Code đổi nhanh hơn bất kỳ index nào mình chịu khó dựng lại.

Cái giá của cách này, bài gốc nói thẳng: agent cần **biết bắt đầu tìm từ đâu**. Hỏi một câu mơ hồ trên codebase lớn thì context window đầy trước khi làm được gì. Đó là lý do phần còn lại của bài gốc nói về harness.

## Harness: phần quanh model

Bài gốc gọi tập hợp các thứ bao quanh model là **harness**, và cho rằng nó quyết định Claude Code làm tốt tới đâu nhiều hơn bản thân model. Mình đồng ý. Người ta hay so model bằng benchmark, nhưng benchmark không biết repo của bạn có luật gì, lệnh test nào, file nào là file sinh ra. Những thứ đó phải nằm trong harness.

Bảng dưới đối chiếu từng thành phần với hai repo:

| Thành phần | Dùng để | Trang này | KD Code |
| --- | --- | --- | --- |
| CLAUDE.md / AGENTS.md | Ngữ cảnh nạp mỗi phiên | `AGENTS.md`, 50 dòng | `AGENTS.md`, 35 dòng |
| Hooks | Ép luật bằng script | Chưa có | Chưa có |
| Skills | Kiến thức nạp khi cần | Chưa có | `effect-ts`, cài qua `skills-lock.json` |
| Plugins | Đóng gói để chia sẻ | — | — |
| MCP | Nối tới tool và dữ liệu ngoài | — | Extension truyền `kdCode.mcpServers` vào mọi phiên agent |
| LSP | Tìm theo symbol | — | Gắn lỗi từ language server vào prompt bằng `@` |
| Subagent | Tách việc tìm hiểu khỏi việc sửa | Nhiều thread song song | Best-of-N trên git worktree |

Đi từng dòng.

### File ngữ cảnh: mình dùng AGENTS.md

Bài gốc nói về `CLAUDE.md`. Cả hai repo của mình dùng `AGENTS.md`, vì mình chạy song song Claude, Codex, OpenCode và vài agent khác, và muốn một file cho tất cả. Claude Code giờ cũng [đọc `AGENTS.md` khi repo không có `CLAUDE.md`](https://www.infoworld.com/article/4224410/claude-code-now-also-accepts-instructions-in-openais-agents-md-format.html), nên mình không phải giữ hai bản.

Lời khuyên mình thấy đáng giá nhất trong bài gốc: file gốc **chỉ nên chứa con trỏ và những cái bẫy quan trọng**, phần còn lại sẽ thành nhiễu. `AGENTS.md` của KD Code làm khá đúng điều này. Ví dụ đoạn về Effect:

```md
Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.
```

File không giải thích Effect. Nó chỉ chỗ. Tài liệu thật nằm trong `node_modules`, đúng phiên bản đang cài, và chỉ được đọc khi agent sắp viết code Effect. Đây đúng là cách "agent tự tìm" phát huy: mình chỉ cần đặt biển chỉ đường.

`AGENTS.md` của trang này thì có vấn đề. Trong 50 dòng, khoảng 17 dòng là luật văn phong viết blog: không dùng gạch ngang dài, không dùng cấu trúc "không phải X, mà là Y", xưng "mình". Luật hay, nhưng chúng được nạp vào **mọi phiên**, kể cả khi agent chỉ sửa một dòng CSS. Theo đúng tinh thần bài gốc, phần này nên ra khỏi file gốc.

### Hooks: phần mình còn thiếu

Chưa repo nào của mình có hook. Mọi kiểm tra cứng đang nằm ở CI: KD Code chạy `npm run check` (format, typecheck, test), trang này chặn mọi PR có trang nào dưới 100 điểm Lighthouse.

CI bắt lỗi, nhưng bắt muộn. Agent đã mở PR, CI đỏ, rồi mới sửa. Bài gốc nói hook ép luật **một cách tất định**, ổn định hơn việc trông vào agent nhớ một dòng hướng dẫn. Mình nhìn lại hai file `AGENTS.md` và thấy ngay hai luật kiểu "nhớ thì làm":

- KD Code: "chạy `npm run format` trước khi xong việc".
- Trang này: "không dùng gạch ngang dài trong bài viết".

Cả hai đều là việc một script làm tốt hơn mô hình ngôn ngữ. Hook `PostToolUse` chạy sau mỗi lần agent sửa file, nên lỗi được sửa ngay trong lượt đó. Cấu hình cụ thể mình để ở phần **Mở rộng**.

Bài gốc còn gợi ý một cách dùng hook mà mình chưa nghĩ tới: hook lúc **kết thúc phiên** để agent tự nhìn lại và đề xuất sửa file ngữ cảnh, khi mọi thứ còn mới. Cách này biến harness thành thứ tự tốt lên thay vì chỉ để chặn lỗi.

### Skills: nạp kiến thức khi cần

Skill giải quyết đúng vấn đề của file ngữ cảnh: kiến thức chuyên sâu chỉ được nạp khi việc cần tới. KD Code có một skill `effect-ts`, kéo từ repo `Effect-TS/skills` và khoá phiên bản bằng `skills-lock.json` (có hash). Skill nằm ở `.agents/skills/`, còn `.claude/skills/effect-ts` là symlink trỏ về đó, nên Claude và các agent khác dùng chung một bản.

Với trang này, phần văn phong blog ở trên là ứng viên số một để chuyển thành skill: agent chỉ nạp khi viết hoặc sửa bài trong `src/content/blog/`.

### Plugins: chưa cần, nhưng hiểu vì sao có

Plugin gói skill, hook và cấu hình MCP thành một thứ cài được, để dev mới vào ngày đầu đã có cùng bộ đồ nghề với người cũ. Mình làm một mình nên chưa cần. `skills-lock.json` là phiên bản nhỏ của cùng ý tưởng: thứ đang chạy tốt được ghi lại và tái tạo được, không nằm trong đầu một người.

### MCP: nối agent với thế giới ngoài repo

KD Code có setting `kdCode.mcpServers`. Extension đọc nó và truyền danh sách MCP server vào mỗi phiên ACP mới, nên agent nào cắm vào cũng có cùng bộ tool. Setting này chỉ đặt được ở phạm vi máy, để một repo lạ không thể tự khai báo MCP server chạy trên máy bạn.

### LSP: ví dụ rõ nhất mình tìm được

Bài gốc nói: `grep` một tên hàm phổ biến trong codebase lớn trả về hàng nghìn kết quả, agent tốn context mở từng file để lọc. LSP chỉ trả về những chỗ trỏ tới đúng symbol đó.

Mình thử ngay trên KD Code. Chuỗi dịch giao diện dùng một hàm tên `t`:

```bash
$ grep -roE '\bt\(' src | wc -l
895
$ grep -rlE '\bt\(' src | wc -l
79
```

895 chỗ trong 79 file. Nhưng đó là **hai hàm `t` khác nhau**: phía extension dùng `t()` từ `src/i18n.ts`, phía webview dùng `t` lấy từ `useL10n()`. Riêng `src/ui/` đã chiếm 624 chỗ. Hỏi agent "đổi chữ ký hàm `t` của extension" mà chỉ có `grep`, nó phải tự lọc ra khoảng 270 chỗ nằm ngoài `src/ui/`. "Find all references" của language server trả đúng danh sách đó ngay.

KD Code đã có một nửa của chuyện này: gõ `@` trong ô chat để gắn lỗi (problems) từ language server của VS Code vào prompt. Nửa còn lại là để agent tự gọi "go to definition", "find references". Với Claude Code, việc đó cần cài plugin code intelligence cho TypeScript và binary language server tương ứng. Mình chưa bật, và đây là thứ mình sẽ thử tiếp.

### Subagent: tách tìm hiểu khỏi sửa

Subagent là một phiên Claude riêng, có context window riêng, làm xong chỉ trả kết quả về. Bài gốc kể vài đội cho một subagent chỉ đọc đi vẽ bản đồ một phân hệ, ghi ra file, rồi agent chính mới sửa với bức tranh đầy đủ.

Mình làm việc theo kiểu gần giống ở mức thô hơn. Khi [làm lại trang này trong 3 ngày](/blog/revamping-my-site-with-ai-agents/), mỗi việc là một thread Claude Code riêng, chạy song song. Còn trong KD Code, [Best-of-N](/blog/why-i-built-kd-code/) gửi một prompt cho nhiều agent, mỗi agent một git worktree. Cả hai đều dựa trên cùng ý: mỗi agent một context sạch, mình chỉ nhìn kết quả.

## File ngữ cảnh cũng hết hạn

Phần mình thấy ít người nói tới: luật viết cho model hôm nay có thể cản model ngày mai. Bài gốc lấy ví dụ một luật bắt chia mọi refactor thành từng file một. Luật đó giúp model cũ, nhưng chặn model mới làm thay đổi xuyên nhiều file, việc nó đã làm tốt.

`AGENTS.md` của KD Code có một dòng kiểu này:

```md
`@types/vscode` must not be newer than `engines.vscode`;
it stays on 1.120 because 1.123 was never published.
```

Dòng này đúng và cần thiết hôm nay. Nhưng nó gắn với một sự kiện cụ thể, và sẽ sai ngay khi có bản `@types/vscode` mới. Nếu không ai dọn, agent sẽ tiếp tục tuân theo một luật đã hết lý do tồn tại.

Bài gốc đề xuất xem lại cấu hình **3 đến 6 tháng một lần**, và mỗi khi có model mới mà kết quả không tốt lên. Mình sẽ chọn mốc 3 tháng, vì repo của mình đổi nhanh.

## Ai chịu trách nhiệm

Phần cuối của bài gốc nói về tổ chức: đợt triển khai nào lan nhanh thì đều có một người hoặc một nhóm nhỏ dựng sẵn đồ nghề trước khi mở cho cả công ty. Tối thiểu là một người chịu trách nhiệm (DRI) cho cấu hình Claude Code: permission, plugin, quy ước file ngữ cảnh.

Ở repo cá nhân, người đó là mình. Ở một đội, mình nghĩ đây là việc nên được giao rõ ràng như việc giữ CI xanh. Nếu không, mỗi người tự viết một bộ prompt riêng, và kinh nghiệm tốt nằm mãi trong đầu vài người.

:::advanced
### Hai hook mình định thêm

Cả hai là hook `PostToolUse`, chạy sau mỗi lần agent dùng `Edit` hoặc `Write`. Hook nhận JSON qua stdin, đường dẫn file nằm ở `tool_input.file_path`.

KD Code, `.claude/settings.json`: tự format file vừa sửa, khỏi phải nhắc.

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '.tool_input.file_path' | xargs npx prettier --write --ignore-unknown"
          }
        ]
      }
    ]
  }
}
```

Trang này: chặn gạch ngang dài giữa câu trong bài viết. Với `PostToolUse`, exit code `2` đưa nội dung stderr về cho agent, nên nó thấy dòng vi phạm và sửa luôn trong lượt đó. Script được đăng ký giống hook ở trên, chỉ đổi `command` thành `"$CLAUDE_PROJECT_DIR"/.claude/hooks/no-em-dash.sh`.

```bash
#!/usr/bin/env bash
# .claude/hooks/no-em-dash.sh
export LC_ALL=C.UTF-8 # grep -P needs a UTF-8 locale for \x{2014}
f=$(jq -r '.tool_input.file_path')
case "$f" in
  *src/content/blog/*.md)
    # U+2014 between two words; table cells holding a lone dash are fine.
    if grep -nP '\w \x{2014} \w' "$f" >&2; then
      echo "Em dash in prose: split the sentence or use a comma, colon or parentheses." >&2
      exit 2
    fi ;;
esac
exit 0
```

Mình viết `\x{2014}` thay vì ký tự thật, để chính file script không vi phạm luật nó kiểm tra. Trên Windows, `jq` cài được qua Scoop.

### Loại file sinh ra khỏi tầm tìm kiếm

Bài gốc gợi ý dùng `permissions.deny` trong `.claude/settings.json` (được commit) để agent không đọc file build và file sinh ra. Với trang này là thư mục build, type sinh ra và báo cáo Lighthouse:

```json
{
  "permissions": {
    "deny": ["Read(./dist/**)", "Read(./.astro/**)", "Read(./.lighthouseci/**)"]
  }
}
```

`.lighthouseci/` đáng chú ý nhất: mỗi lần chạy Lighthouse CI sinh ra nhiều báo cáo JSON rất to. Một lần `grep` lỡ quét vào đó là tốn context vô ích.

### Tách luật văn phong thành skill

Phần "Blog Writing Style" trong `AGENTS.md` sẽ chuyển sang `.claude/skills/blog-writing/SKILL.md`. Trường `description` trong frontmatter quyết định khi nào skill được nạp, nên mình sẽ ghi rõ "dùng khi viết hoặc sửa file trong `src/content/blog/`". File gốc chỉ giữ lại một dòng trỏ tới skill.

Codex và OpenCode không đọc `.claude/skills/`. Nên mình sẽ làm giống KD Code: đặt skill ở `.agents/skills/` và symlink sang `.claude/skills/`.
:::

## Câu trả lời ngắn khi ai đó hỏi về AI trong quy trình phát triển

Đọc xong bài này, câu trả lời của mình gọn hơn trước:

> Model viết code, nhưng chất lượng đến từ harness quanh nó: file ngữ cảnh chỉ đường, hook và CI ép luật, skill nạp kiến thức khi cần, LSP và MCP cho agent nhìn đúng thứ cần nhìn. Việc của mình là dựng và giữ harness đó, rồi duyệt kết quả.

Bài gốc dài 18 phút đọc và có cả bảng so sánh các thành phần, đáng đọc trọn: [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start).

Bản nháp bài này do Claude Code viết trong chính repo của trang, theo đúng `AGENTS.md` mình nhắc ở trên. Mình đọc lại và duyệt trước khi đăng.
