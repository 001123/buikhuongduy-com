---
title: "Claude Code làm việc thế nào trong codebase lớn: giải thích bài của Anthropic"
seoTitle: "Claude Code trong codebase lớn: giải thích bài của Anthropic"
description: "Giải thích bài \"How Claude Code works in large codebases\" của Anthropic: vì sao Claude Code tự tìm code thay vì dùng index, harness gồm CLAUDE.md, hooks, skills, plugins, MCP, LSP và subagent là gì, và ba cách cấu hình các đội triển khai thành công hay dùng."
pubDate: 2026-12-05T00:30:00+07:00
category: ai
tags: [ai, agents, claude-code, developer-experience]
---

:::tldr
- Bài gốc: [How Claude Code works in large codebases: Best practices and where to start](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start), Anthropic đăng ngày 14/5/2026, viết cho đội kỹ sư ở doanh nghiệp lớn.
- Claude Code **tự đi tìm code** như một kỹ sư: duyệt thư mục, đọc file, `grep`. Không cần index, nên không bị index cũ. Đổi lại, nó cần biết bắt đầu tìm từ đâu.
- **Harness** (mọi thứ quanh model) quyết định kết quả nhiều như chính model. Gồm 5 điểm mở rộng: CLAUDE.md, hooks, skills, plugins, MCP. Cộng thêm LSP và subagent.
- Ba cách cấu hình hay gặp ở các đội thành công: làm codebase **dễ tìm đường**, **dọn cấu hình** khi model mới ra, và giao cho **một người chịu trách nhiệm**.
:::

Anthropic có một loạt bài tên "Claude Code at scale" cho các đội dùng Claude Code ở quy mô doanh nghiệp. Bài mở đầu, [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start), tổng hợp những gì đội Applied AI của họ thấy ở các đợt triển khai thành công.

"Codebase lớn" trong bài khá rộng: monorepo hàng triệu dòng, hệ thống legacy vài chục năm, hàng chục microservice nằm ở nhiều repo, và cả những ngôn ngữ ít người nghĩ tới khi nói về AI coding như C, C++, C#, Java, PHP. Bài viết dài 18 phút đọc. Mình ghi lại các ý chính theo thứ tự của bài, kèm giải thích cho dễ hiểu.

## Claude Code tìm code như thế nào

Nhiều công cụ AI coding dùng **RAG**: nhúng (embed) toàn bộ codebase thành vector, lúc hỏi thì lấy ra những đoạn gần nhất với câu hỏi. Cách này cần một pipeline chạy liên tục để index theo kịp code.

Bài gốc chỉ ra chỗ hỏng: ở quy mô lớn, pipeline embedding không đuổi kịp một đội đang commit liên tục. Index phản ánh code của vài tuần, vài ngày hay vài giờ trước. Kết quả trả về có thể là một hàm đã đổi tên hai tuần trước, hoặc một module đã bị xoá ở sprint trước, và không có dấu hiệu gì cho thấy nó đã cũ.

Claude Code làm khác. Nó tìm code giống một kỹ sư: duyệt hệ thống file, đọc file, dùng `grep` tìm đúng thứ cần, đi theo các tham chiếu. Nó chạy trên máy của dev, đọc code đang có trên đĩa. Không có index nào phải dựng, bảo trì hay tải lên server. Bài gọi cách này là **agentic search**.

Cái giá: agentic search chạy tốt nhất khi Claude có đủ ngữ cảnh ban đầu để **biết nên tìm ở đâu**. Nếu bạn bảo nó tìm mọi chỗ có một pattern mơ hồ trong codebase cả tỷ dòng, context window sẽ đầy trước khi việc bắt đầu. Nên chất lượng tìm kiếm phụ thuộc vào việc codebase được chuẩn bị tốt tới đâu, và đó là chủ đề của phần còn lại.

## Harness quan trọng ngang model

Bài gốc nói một hiểu lầm hay gặp: khả năng của Claude Code chỉ do model quyết định. Các đội so benchmark, thử model trên vài bài test. Trong thực tế, hệ sinh thái dựng quanh model, gọi là **harness**, ảnh hưởng tới kết quả nhiều hơn bản thân model.

Harness có 5 điểm mở rộng. Bài nhấn mạnh **thứ tự dựng** quan trọng, vì lớp sau dựa trên lớp trước.

### 1. CLAUDE.md: dựng đầu tiên

File ngữ cảnh mà Claude tự đọc khi bắt đầu mỗi phiên. File ở thư mục gốc cho bức tranh tổng thể, file ở thư mục con cho quy ước riêng của phần đó. Đây là thứ cho Claude kiến thức về codebase để làm gì cũng tốt.

Vì file được nạp ở **mọi phiên**, dù việc là gì, nên chỉ giữ những gì áp dụng rộng. Nhồi nhiều vào đây sẽ kéo hiệu năng xuống.

### 2. Hooks: làm hệ thống tự tốt lên

Hook là script chạy ở những thời điểm nhất định trong phiên. Đa số đội nghĩ hook để chặn Claude làm sai. Bài gốc cho rằng giá trị lớn hơn nằm ở **cải tiến liên tục**:

- Hook lúc **kết thúc phiên** cho Claude nhìn lại những gì đã xảy ra và đề xuất sửa CLAUDE.md, khi ngữ cảnh còn mới.
- Hook lúc **bắt đầu phiên** nạp ngữ cảnh riêng theo đội, để mỗi dev có đúng cấu hình cho module của mình mà không phải tự chỉnh.

Với việc kiểm tra tự động như lint và format, hook chạy **tất định**, cho kết quả ổn định hơn trông vào việc Claude nhớ một dòng hướng dẫn.

### 3. Skills: kiến thức nạp khi cần

Codebase lớn có hàng chục loại việc, và không phải phiên nào cũng cần mọi kiến thức. Skill giải quyết chuyện này bằng **progressive disclosure**: quy trình và kiến thức chuyên sâu được đóng gói riêng, chỉ nạp khi việc cần tới. Ví dụ trong bài: skill review bảo mật được nạp khi Claude đánh giá lỗ hổng, skill xử lý tài liệu được nạp khi có thay đổi code cần cập nhật docs.

Skill còn có thể gắn với **đường dẫn**. Đội sở hữu dịch vụ thanh toán gắn skill deploy của họ vào thư mục đó, nên nó không tự nạp khi người khác làm ở chỗ khác trong monorepo.

### 4. Plugins: phân phối thứ đang chạy tốt

Ở codebase lớn, cấu hình tốt hay bị "truyền miệng", chỉ vài người biết. Plugin gói skill, hook và cấu hình MCP thành một gói cài được. Dev mới cài plugin ngày đầu là có ngay cùng ngữ cảnh và khả năng với người đã dùng lâu. Bản cập nhật plugin được phân phối qua marketplace do tổ chức quản lý.

Ví dụ trong bài: một công ty bán lẻ lớn làm skill nối Claude với nền tảng phân tích nội bộ để nhân viên phân tích kinh doanh lấy số liệu mà không rời công việc. Họ đóng thành plugin trước khi mở rộng cho cả bộ phận.

### 5. MCP servers: mở rộng mọi thứ

MCP là cách Claude kết nối tới tool nội bộ, nguồn dữ liệu và API mà nó không tự với tới được. Các đội làm tốt nhất dựng MCP server cung cấp **tìm kiếm có cấu trúc** như một tool Claude gọi trực tiếp. Đội khác nối Claude với tài liệu nội bộ, hệ thống ticket hay nền tảng phân tích.

### Thêm: LSP

Language Server Protocol là thứ chạy sau "go to definition" và "find all references" trong IDE. Đưa nó cho Claude thì Claude tìm **theo symbol**, đi từ lời gọi hàm tới định nghĩa, lần theo tham chiếu qua nhiều file, phân biệt được hai hàm cùng tên ở hai ngôn ngữ khác nhau. Không có LSP, Claude khớp theo chuỗi và có thể dừng ở nhầm symbol.

Bài kể một công ty phần mềm triển khai LSP cho cả tổ chức **trước khi** mở Claude Code, chỉ để việc tìm đường trong code C và C++ ổn định ở quy mô lớn. Với codebase nhiều ngôn ngữ, bài coi đây là một trong những khoản đầu tư đáng nhất.

### Thêm: Subagent

Subagent là một phiên Claude riêng, có context window riêng. Nó nhận việc, làm xong, và chỉ trả kết quả cuối về cho phiên chính. Khi harness đã sẵn sàng, một số đội cho một subagent **chỉ đọc** đi vẽ bản đồ một phân hệ và ghi kết quả ra file, rồi agent chính mới sửa code với bức tranh đầy đủ.

### Cả bảy thành phần trong một bảng

| Thành phần | Là gì | Khi nào nạp | Hợp nhất cho |
| --- | --- | --- | --- |
| CLAUDE.md | File ngữ cảnh Claude tự đọc | Mọi phiên | Quy ước và kiến thức chung của dự án |
| Hooks | Script chạy ở các thời điểm chính | Khi có sự kiện | Tự động hoá hành vi, kiểm tra tất định |
| Skills | Hướng dẫn đóng gói cho từng loại việc | Khi cần | Chuyên môn dùng lại giữa các dự án |
| Plugins | Gói gồm skill, hook, cấu hình MCP | Luôn có sau khi cài | Phân phối cấu hình cho cả tổ chức |
| LSP | Phân tích code theo ngôn ngữ | Luôn có sau khi cài | Tìm theo symbol, nhất là codebase nhiều ngôn ngữ |
| MCP | Kết nối tới tool và dữ liệu ngoài | Luôn có sau khi cài | Cho Claude với tới hệ thống nội bộ |
| Subagent | Phiên Claude riêng cho một việc | Khi được gọi | Tách việc tìm hiểu khỏi việc sửa, chạy song song |

Bài ghi chú thêm: LSP được dùng qua lớp plugin, còn subagent là một khả năng giao việc, khác với các điểm cấu hình ở trên.

## Ba cách cấu hình của các đợt triển khai thành công

Cấu hình cụ thể phụ thuộc nhiều vào cấu trúc từng codebase. Nhưng bài gốc thấy ba pattern lặp lại.

### Pattern 1: làm codebase dễ tìm đường

Claude giúp được tới đâu bị giới hạn bởi việc nó tìm đúng ngữ cảnh tới đâu. Nạp quá nhiều vào mỗi phiên thì hiệu năng giảm. Quá ít thì Claude đi mò. Các đội hiệu quả nhất đầu tư từ đầu để codebase "đọc được" với Claude:

- **CLAUDE.md gọn và chia tầng.** Claude nạp chúng cộng dồn khi đi sâu vào cây thư mục. File gốc chỉ nên có con trỏ và những cái bẫy quan trọng. Thêm gì nữa sẽ thành nhiễu.
- **Khởi động Claude ở thư mục con thay vì ở gốc repo.** Nghe ngược với thói quen monorepo, nhưng Claude tự đi ngược lên cây thư mục và nạp mọi CLAUDE.md trên đường, nên ngữ cảnh ở gốc không mất.
- **Lệnh test và lint riêng cho từng thư mục.** Chạy cả bộ test khi chỉ sửa một service sẽ timeout và phí context vào output không liên quan. CLAUDE.md ở thư mục con nên ghi lệnh áp dụng cho phần đó. Với monorepo ngôn ngữ biên dịch có phụ thuộc chằng chịt giữa các thư mục, việc này khó hơn và có thể cần cấu hình build riêng.
- **Loại file sinh ra, file build và code bên thứ ba.** Commit luật `permissions.deny` trong `.claude/settings.json` để cả đội có cùng cấu hình mà không ai phải tự chỉnh. Ai làm việc với chính code generator thì ghi đè trong cấu hình local, không ảnh hưởng người khác.
- **Bản đồ codebase khi cấu trúc thư mục không tự nói lên được.** Một file markdown nhỏ ở gốc, mỗi thư mục cấp đầu một dòng mô tả, cho Claude một mục lục để đọc trước khi mở file. Repo có hàng trăm thư mục cấp đầu thì chia tầng: file gốc chỉ tả cấp cao nhất, CLAUDE.md ở thư mục con tả cấp tiếp theo. Trường hợp đơn giản thì `@` nhắc thẳng file hoặc thư mục cần đọc là đủ.
- **Chạy LSP để tìm theo symbol thay vì theo chuỗi.** `grep` một tên hàm phổ biến có thể ra hàng nghìn kết quả, và Claude tốn context mở từng file để lọc. LSP chỉ trả về tham chiếu tới đúng symbol đó, nên việc lọc xảy ra trước khi Claude đọc gì. Cần cài plugin code intelligence cho ngôn ngữ của bạn và binary language server tương ứng.

Bài cũng thừa nhận giới hạn: với codebase hàng trăm nghìn thư mục, hàng triệu file, hoặc legacy không dùng git, cách CLAUDE.md chia tầng vẫn có thể không đủ. Anthropic hẹn nói về những trường hợp này ở các bài sau trong loạt.

### Pattern 2: dọn CLAUDE.md khi model thay đổi

Đây là phần mình thấy ít người nhắc nhất. Hướng dẫn viết cho model hiện tại có thể **cản** model sau.

Ví dụ trong bài: một luật trong CLAUDE.md bắt chia mọi refactor thành từng thay đổi một file. Nó giúp model cũ không lạc hướng, nhưng sẽ chặn model mới làm thay đổi phối hợp nhiều file, việc model mới đã làm tốt.

Skill và hook dựng ra để bù cho giới hạn của model hay của chính Claude Code cũng vậy. Bài kể một hook chặn mọi lần ghi file để ép chạy `p4 edit` trong codebase dùng Perforce. Khi Claude Code có chế độ Perforce sẵn, hook đó thành thừa.

Lời khuyên: xem lại cấu hình **3 đến 6 tháng một lần**, và mỗi khi có model mới ra mà kết quả có vẻ chững lại.

### Pattern 3: giao trách nhiệm quản lý Claude Code

Cấu hình kỹ thuật thôi chưa đủ để mọi người dùng. Các tổ chức làm tốt đầu tư cả vào tầng tổ chức.

Những đợt triển khai lan nhanh nhất đều có một khoản đầu tư hạ tầng **trước khi mở rộng**. Một nhóm nhỏ, có khi chỉ một người, nối sẵn đồ nghề để lần đầu dev dùng Claude là đã khớp với quy trình. Ở một công ty, vài kỹ sư làm sẵn bộ plugin và MCP có từ ngày đầu. Ở công ty khác, cả một đội chuyên quản lý công cụ AI coding dựng xong hạ tầng trước. Cả hai trường hợp, lần đầu dùng, dev làm được việc ngay, và việc dùng lan ra từ đó.

Các nhóm làm việc này thường nằm dưới bộ phận developer experience hoặc developer productivity. Một vai trò mới đang xuất hiện là **agent manager**: nửa PM nửa kỹ sư, chuyên quản lý hệ sinh thái Claude Code. Tổ chức chưa có đội riêng thì tối thiểu cần một **DRI** (người chịu trách nhiệm trực tiếp): có quyền quyết định settings, chính sách permission, marketplace plugin, quy ước CLAUDE.md, và có trách nhiệm giữ chúng luôn cập nhật.

Phong trào tự phát từ dưới lên tạo hứng khởi, nhưng dễ phân mảnh nếu không ai gom lại thứ đang chạy tốt. Không có người làm việc đó, kiến thức nằm trong đầu vài người và việc dùng sẽ chững lại.

Ở tổ chức lớn, nhất là ngành có quản lý chặt, câu hỏi quản trị xuất hiện sớm: ai kiểm soát skill và plugin nào được dùng, làm sao để hàng nghìn kỹ sư không tự làm lại cùng một thứ, làm sao để code do AI viết đi qua cùng quy trình review như code người viết. Bài gợi ý bắt đầu với một bộ skill được duyệt sẵn, quy trình code review bắt buộc, quyền truy cập hạn chế, rồi mở rộng dần khi đã tin tưởng. Các đợt triển khai suôn sẻ nhất thường lập nhóm liên phòng ban từ sớm, gồm kỹ sư, bảo mật thông tin và quản trị, để cùng đặt yêu cầu và lộ trình.

## Khi nào lời khuyên này cần điều chỉnh

Claude Code được thiết kế cho môi trường phần mềm "thông thường": kỹ sư là người đóng góp chính, repo dùng Git, code theo cấu trúc thư mục chuẩn. Phần lớn codebase lớn khớp mô hình này. Những trường hợp như game engine có nhiều file binary lớn, hệ thống quản lý phiên bản khác thường, hay người không phải kỹ sư cùng sửa code sẽ cần cấu hình thêm.

:::advanced
### Các ý trong bài trông thế nào trong file cấu hình

Phần này là ví dụ minh hoạ của mình cho một monorepo giả định, để dễ hình dung. Bài gốc không đưa code.

**CLAUDE.md chia tầng.** File gốc chỉ có mục lục và bẫy chung, file ở thư mục service có lệnh riêng:

```md
<!-- CLAUDE.md (repo root) -->
- services/: one folder per backend service, each has its own CLAUDE.md
- web/: Next.js app
- Never edit files under generated/; run `pnpm codegen` instead.
```

```md
<!-- services/payments/CLAUDE.md -->
- Test: `pnpm --filter payments test` (not the root suite)
- Money is integer cents; never use floats.
```

Mở Claude Code trong `services/payments/`, nó vẫn nạp cả file gốc vì tự đi ngược lên cây thư mục.

**Loại file sinh ra bằng `permissions.deny`**, commit trong `.claude/settings.json`:

```json
{
  "permissions": {
    "deny": ["Read(./dist/**)", "Read(./generated/**)", "Read(./vendor/**)"]
  }
}
```

**Hook format tất định**: chạy Prettier trên file vừa sửa sau mỗi lần Claude dùng `Edit` hoặc `Write`. Hook nhận JSON qua stdin, đường dẫn file nằm ở `tool_input.file_path`.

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

So với việc ghi "nhớ chạy Prettier" vào CLAUDE.md, hook này không bao giờ quên, và không tốn dòng nào trong file ngữ cảnh.

### Vì sao grep không đủ ở codebase lớn

Giả sử repo có một hàm dịch chuỗi tên `t`. `grep` tìm `t(` sẽ ra mọi lời gọi của mọi hàm tên `t`, mọi biến tên `t` được gọi như hàm, và cả chỗ nằm trong comment. Nếu frontend và backend mỗi bên có một hàm `t` riêng, Claude phải mở từng file để biết lời gọi nào thuộc hàm nào. "Find all references" của language server biết ngay, vì nó hiểu import và kiểu dữ liệu.
:::

## Mình rút ra gì

Điều mình nhớ nhất sau khi đọc: chất lượng làm việc với agent phụ thuộc nhiều vào **việc chuẩn bị ngữ cảnh** hơn là chọn model nào. Và phần chuẩn bị đó cần được bảo trì như code: gọn, chia tầng, có người chịu trách nhiệm, và dọn lại khi model thay đổi.

Bài gốc có thêm sơ đồ các lớp mở rộng và bảng so sánh đầy đủ (gồm cả lỗi hay gặp với từng thành phần), đáng đọc trọn: [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start).
