---
title: "Claude Opus 5.6: mạnh hơn ở đâu, cách prompt cho đúng và những điểm dễ vấp trên API"
seoTitle: "Claude Opus 5.6: benchmark, cách prompt và lưu ý API"
description: "Tổng hợp chi tiết về Claude Opus 5.6 (ra mắt 21/12/2026) từ playbook của Addy Osmani, tài liệu chính thức của Anthropic và phản hồi cộng đồng: benchmark, vision và computer use, cách giao việc và viết CLAUDE.md, so với Fable 5.2 và Sonnet 5.6, breaking change trên API và tranh cãi quanh safeguard."
pubDate: 2026-12-22T11:00:00+07:00
category: ai
tags: [ai, claude, anthropic, llm, claude-code]
---

:::tldr
- **Claude Opus 5.6** ra mắt ngày **21/12/2026** cùng **Sonnet 5.6** (model mặc định mới cho gói Free), giữ nguyên giá API của thế hệ 5.5: **$4 / $20** mỗi triệu token vào / ra, context 1M, output tối đa 128K, knowledge cutoff tháng 10/2026. Model ID: `claude-opus-5-6`.
- Bước nhảy rõ nhất so với Opus 5.5 nằm ở **vision**, nhận thức không gian (spatial awareness), dựng 3D / mô phỏng bằng code, **computer use** chính xác hơn và khả năng tự kiểm tra. Trên FrontierCode 2.0 ở mức `medium` effort, Opus 5.6 đạt **56%** so với **31%** của Opus 5.5 với chi phí mỗi lượt thấp hơn.
- Cách dùng hiệu quả nhất (theo playbook của Addy Osmani): giao trọn bài toán kèm tiêu chí chấm điểm, đưa thẳng bản vẽ / ảnh chụp màn hình, lên kế hoạch cho vòng review thứ hai (hoặc gọi fresh subagent), và viết luật vào `CLAUDE.md` để chặn việc test quá đà ở tác vụ nhỏ.
- Opus 5.6 vượt [Fable 5.2](/blog/claude-fable-5-2/) trên phần lớn benchmark với giá token bằng một nửa, nhưng Anthropic vẫn chọn Fable 5.2 khi cần điều phối nhiều agent hoặc chạy tự động nhiều ngày.
- Mặt trái đáng chú ý: bộ classifier an toàn mới rất chặt (gồm cả sinh học, mật mã học và nghiên cứu LLM pretraining), bắt buộc lưu dữ liệu 30 ngày trừ tổ chức đủ điều kiện zero data retention (ZDR), và API kiểm tra lịch sử hội thoại kiểu append-only trên mọi tài khoản.
:::

Ngày 21/12/2026, Anthropic phát hành **Claude Opus 5.6** và **Claude Sonnet 5.6**, kèm theo [Claude 3D Builds](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6) (dạng artifact mới để dựng và xuất mô hình 3D) và hạn mức dùng gấp đôi dịp cuối năm (từ 21/12/2026 đến 3/1/2027 cho các gói trả phí đủ điều kiện). Cùng ngày, Addy Osmani đăng bài playbook [Getting the most out of Opus 5.6](https://claude.dev/blog/getting-the-most-out-of-opus-5-6/) ghi lại hơn chục bài thử nghiệm đối đầu giữa Opus 5.6, Opus 5.5 và Fable 5.2.

Mình đọc hết playbook đó, đối chiếu với [bài công bố chính thức](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), bộ tài liệu API ([overview](https://platform.claude.com/docs/en/models/opus-5-6/overview), [what's new](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6), [prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6), [migration guide](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide)) và các đánh giá độc lập đầu tiên để gom thành một bài tổng hợp thực tế: Opus 5.6 thật sự hơn ở đâu, cần đổi cách prompt thế nào, và những chỗ có thể làm gãy code khi nâng cấp qua API.

## Điểm benchmark và chi phí trên mỗi tác vụ

Dưới đây là các con số từ bảng đánh giá của Anthropic (mỗi model chạy ở mức `effort` cao nhất được công bố, trừ khi ghi chú khác):

| Bài đánh giá | Opus 5.6 | Opus 5.5 | Fable 5.2 | Sonnet 5.6 | GPT-6.3 Astra | Gemini 4 Neon |
| --- | --- | --- | --- | --- | --- | --- |
| FrontierCode 2.0 Main (agentic coding) | **57,6%** (`xhigh`) | 47,3% | 50,2% (`xhigh`) | 52,1% (`xhigh`) | 44,1% | 46,2% (`high`) |
| Terminal-Bench 4.1 (agentic coding) | **73,0%** | 69,2% | 68,0% | 67,9% | 67,3% | 65,2% |
| Terminal-Bench-Science 0.1 | **79,3%** | 58,7% | 74,6% | 74,9% | 78,9% | 70,5% |
| AA Intelligence Index v5.1 | **65** | 55 | 62 | 59 | 61 | 59 |
| BenchCAD 2.1 (visual reasoning, có tools) | **91,4%** | 65,3% | 83,5% | 82,0% | — | — |
| RoboDojo Sim (robotics) | **82,2%** | 39,4% | 64,9% | 59,6% | 75,5% | 44,2% |
| AutomationBench 1.5 (business workflows) | 63,0% | 27,0% | 45,0% | 50,0% | 45,0% | **71,0%** |
| Harvey LAB 2.0 (pháp lý, Elo) | **2219** | 2031 | 2132 | 2109 | 1996 | 1719 |
| HealthBench Professional (y tế) | **76,7%** | 71,4% | 71,1% | 76,1% | 72,0% | 75,1% |
| CVE Rediscovery (tắt safeguard) | **91,2%** | 81,2% | 91,0% (Mythos 5.2) | 85,6% | — | — |

Nhìn qua bảng này có ba điểm đáng để ý.

Thứ nhất, Opus 5.6 vượt cả [Fable 5.2](/blog/claude-fable-5-2/) (vốn đắt gấp đôi) trên mọi bài test trong bảng, đặc biệt ở nhóm tác vụ cần tư duy không gian và kỹ thuật như BenchCAD 2.1 (+26,1 điểm so với Opus 5.5) và RoboDojo Sim (+42,8 điểm). Riêng AutomationBench 1.5, Gemini 4 Neon vẫn dẫn trước (71,0% so với 63,0%).

Thứ hai, giá mỗi token giữ nguyên ($4 vào / $20 ra), nhưng **chi phí trên mỗi tác vụ lại giảm** ở mức mặc định. Trên FrontierCode 2.0 ở `medium` effort, Opus 5.6 đạt **56%** so với **31%** của Opus 5.5 với chi phí mỗi lần chạy thấp hơn. Trên AA Intelligence Index v5.1, bản `medium` đạt 59 (Opus 5.5 là 45, tốn kém hơn), còn bản `high` đạt 61, ngang điểm cao nhất của GPT-6.3 Astra với khoảng một phần ba chi phí. Thử nghiệm sớm của [GitHub Copilot](https://blog.github.com/changelog/2026-12-21-claude-opus-5-6-and-claude-sonnet-5-6-in-github-copilot/) cũng ghi nhận kết quả tương tự: Opus 5.6 giải được nhiều bài terminal và coding nhiều bước hơn Opus 5.5 với ít bước hơn, và tốn ít token hơn hẳn trong VS Code.

Thứ ba, **Sonnet 5.6** ($2 / $10) đạt 52,1% trên FrontierCode 2.0, vượt luôn Opus 5.5 (47,3%) và trở thành model mặc định cho gói Free trên claude.ai. Lưu ý nhỏ là trong Claude Code ở cấu hình mặc định, Sonnet 5.6 gọi nhiều tool hơn nên tốn hơn Sonnet 5.5 khoảng 10%; hạ xuống `low` effort sẽ giảm chi phí mà chất lượng vẫn cao hơn đời cũ.

## Opus 5.6 khác Opus 5.5 ở đâu trong thực tế?

Số benchmark chỉ nói một phần. Bài viết của Addy Osmani trên `claude.dev` cho thấy sự khác biệt rõ hơn nhiều khi đặt cả hai model vào cùng một prompt thực tế.

### Giao trọn bài toán lớn: tự tìm hướng giải mới

Thay đổi lớn nhất khi chuyển sang Opus 5.6 là bạn có thể giao một bài toán hoàn chỉnh kèm cách tự chấm điểm, rồi để model tự chọn chiến lược.

Trong bài test viết chess engine bằng Claude Code (giới hạn 1 giờ, không internet, không cài sẵn phần mềm cờ vua), mỗi model chạy 5 lần ở `medium` effort rồi đấu 100 ván với nhau. Engine của Opus 5.6 thắng Opus 5.5 **98–2–0** và thắng Fable 5.2 **93–6–1**. Chi tiết thú vị nằm ở cách nó làm: trong vài phút đầu nó dựng một engine cơ bản, sau đó tự cho engine đánh với chính mình rồi huấn luyện một neural network nhỏ để đánh giá thế cờ thay cho bộ luật viết tay. Hành vi này xuất hiện ở cả 5 lần chạy dù prompt không hề nhắc tới machine learning. Kết quả tương tự cũng lặp lại khi thử với cờ shogi và cờ vây (Go).

Một vài bài thử khác cùng kiểu giao mục tiêu mở:

- **Điều phối cảng container mô phỏng:** Prompt chỉ đưa mục tiêu dỡ hàng và một bản mô phỏng có chấm điểm. Sau khoảng 4 giờ thời gian mô phỏng, phần mềm của Opus 5.6 dỡ xong toàn bộ **360 container**, còn Opus 5.5 chỉ được **89**. Lý do nằm ở đội xe tải: code của Opus 5.6 kiểm tra lộ trình các xe khác trước khi điều xe để tránh kẹt, còn xe của Opus 5.5 liên tục tắc nghẽn khiến cần cẩu phải đứng chờ.
- **Phân loại ảnh từ 1 ví dụ mỗi lớp (29 vật thể, giới hạn 2 giờ, `high` effort):** Vì một ảnh là quá ít để train, model phải tự viết code sinh thêm dữ liệu huấn luyện. Trên tập test 870 ảnh (trung bình 10 lần chạy), Opus 5.6 đạt **50%** độ chính xác, gần gấp đôi Opus 5.5 (**28%**).
- **Máy ảo chạy Linux desktop trong tab trình duyệt:** Với giới hạn 10 phút, Opus 5.6 làm chạy được ở 3/5 lần, còn Opus 5.5 từ chối vì không đủ thời gian ở cả 5 lần. Khi nới lên 12 giờ, cả hai đều xong nhưng máy ảo của Opus 5.6 boot trong **35 giây**, còn Opus 5.5 mất gần **2 phút**.

Áp dụng sang việc dev hằng ngày cũng theo đúng nguyên tắc đó, dễ thử nhất là **tối ưu hiệu năng (performance)** vì model tự đo được trước và sau. Đội Anthropic đưa codebase mã nguồn mở `Python-Markdown` (bản 3.11.4) cho hai model kèm prompt ngắn: tìm nguyên nhân chậm khi chuyển tài liệu dài, đo trước rồi sửa nút thắt lớn nhất, chỉ giữ thay đổi nếu nhanh hơn rõ rệt và qua hết test.

Nút thắt thật nằm ở đoạn văn có nhiều link: sau khi xử lý xong mỗi link, thư viện đọc lại cả đoạn từ đầu. Opus 5.6 tìm trúng lỗi này ở **5/5 lần chạy** (mất 4–11 phút mỗi lần), kéo thời gian chuyển 1.000 link từ khoảng **4 giây** xuống **0,03 giây**. Opus 5.5 chỉ tìm ra 2/5 lần (3 lần còn lại đi tối ưu một phần nhỏ ở tính năng footnote).

### Vision, bản vẽ kỹ thuật và 3D

Đây là mảng Addy Osmani khuyên nên thử đầu tiên trong công việc.

Đội Anthropic đưa 12 trang bản vẽ sửa chữa thật của National Park Service (cho một nhà hội họp cũ ở Philadelphia) kèm mẫu bảng dự thầu, yêu cầu dựng một file HTML chạy offline gồm mô hình 3D xoay được 6 góc nhìn bên cạnh bảng bóc tách khối lượng, click dòng nào thì bộ phận tương ứng trên mô hình 3D sáng lên. Trên 31 hạng mục khối lượng, cửa sổ và cửa ra vào được kiểm tra, Opus 5.6 đọc đúng toàn bộ **5/5 lần**. Opus 5.5 nhìn chung dựng trang khá giống, nhưng đọc nhầm kích thước phào mái mặt trước từ 25 feet thành 15 feet.

Năng lực không gian này cũng là nền cho hai công cụ mới của Anthropic:

- **Claude 3D Builds** (beta trên gói Pro, Max, Ultra): mô tả bằng chữ hoặc chụp ảnh phác thảo, Claude dựng mô hình 3D, chỉnh sửa trực tiếp, chạy kiểm tra ứng suất đơn giản rồi xuất ra file **STL**, **3MF** (cho in 3D) hoặc **STEP** (mở tiếp trong phần mềm CAD). Bạn cũng có thể nạp sẵn file STEP, STL, 3MF hoặc OBJ để chỉnh sửa.
- **Claude Motion** (gói Team và Enterprise): đính kèm một ảnh infographic có sẵn và nhắn đúng một câu `"Can you animate this scene?"`, Opus 5.6 tự tách infographic thành chuỗi 5 cảnh chuyển động mạch lạc.

### Thích ứng khi yêu cầu đổi giữa chừng

Dự án thực tế ít khi đi thẳng từ đầu tới cuối mà không đổi spec. Bài thử của Anthropic khá gắt: cả hai model thiết kế một bảng mạch in (PCB) kiêm luôn cuộn dây cho động cơ quay đầu camera. Sau khi đã ra sơ đồ mạch và layout hoàn chỉnh, đội cơ khí gửi lại bản vẽ có đánh dấu bằng bút xanh: mở rộng lỗ tròn ở giữa từ 12 mm lên 22 mm và dời một lỗ nhỏ khác, yêu cầu giữ nguyên mô-men xoắn và toàn bộ 33 tiêu chí kiểm tra cũ.

Ở `max` effort, bản mạch sửa lại của Opus 5.6 vượt qua toàn bộ **70 bài kiểm tra** ở **3/5 lần chạy**, và tăng lên **4/5** sau một vòng nhận review feedback tự động (2/5 nếu tính theo bộ check gốc trước khi chỉnh lại một số điều kiện kiểm tra). Opus 5.5 trượt ở cả 5 lần, cả trước lẫn sau vòng review.

### Computer use: điều khiển chuột chính xác hơn hẳn

Với những phần mềm không có API, model phải nhìn ảnh chụp màn hình rồi kéo thả chuột. Opus 5.6 nhảy vọt rõ ở thao tác kéo chính xác và xoay góc:

- **Ghép tranh 300 mảnh hình Trái Đất** (chỉ dùng screenshot và chuột): Opus 5.6 ghép xong toàn bộ **300 mảnh**; Opus 5.5 chỉ ghép được **28 mảnh** trong cùng thời gian.
- **Ghép tranh 144 mảnh không có hình mẫu** (kéo để di chuyển, cuộn chuột để xoay 15 độ mỗi nấc, giới hạn 900 thao tác): Opus 5.6 hoàn thành **5/5 lần** trong 13–17 phút. Opus 5.5 thất bại cả 5 lần, chỉ ghép được 27–43 mảnh.

Một chi tiết rất đáng nhớ trong video ghép 144 mảnh: những phút đầu, Opus 5.5 có vẻ dẫn trước vì bắt đầu ghép ngay, còn Opus 5.6 mất gần **6 phút** chỉ để lên kế hoạch và xoay từng mảnh về đúng chiều trước khi ghép mảnh đầu tiên. Nếu đang ngồi canh màn hình, bạn rất dễ sốt ruột bấm dừng sớm.

Tính năng computer use hiện có trong Claude desktop app và Claude Code (bật trong Settings với gói Pro, Max, Ultra; đang rollout beta cho Team và Enterprise nếu admin bật).

### Dựng animation và video bằng code

Opus 5.6 là model sinh text và code, nên mọi ảnh minh hoạ, cảnh 3D hay video nó tạo ra đều đến từ code render (như C++, JavaScript, Blender script). Điểm lợi cho team kỹ thuật là bạn có thể đổi một con số, nhãn chữ hay góc máy rồi render lại chính xác, rất hợp để làm video ngắn giải thích pull request phức tạp hoặc kể lại diễn biến một sự cố production.

Điểm cần lưu ý nằm ở cách tiếp cận mặc định của hai model. Với cùng một prompt tả ly nước bị đổ, Opus 5.5 viết JavaScript vẽ real-time trong trình duyệt, còn Opus 5.6 tự viết hẳn một **ray tracer** và bộ mô phỏng chất lỏng bằng C++. Ở bài chim đậu trên cành, Opus 5.6 chạy gần 6 giờ (Opus 5.5 chạy khoảng 2 giờ) để render offline chất lượng cao. Vì vậy, muốn chạy mượt thời gian thực hay render đẹp từng frame, bạn cần nói rõ ngay từ đầu (`"This has to run at 60 frames a second on a laptop"` so với `"take as long as you need for each frame"`).

[Simon Willison](https://simonwillison.net/2026/Dec/21/claude-5-6/) khi thử cho Opus 5.6 dựng một đoạn video trong 50 phút ở `max` effort còn bắt gặp một chi tiết khá thú vị: vì Claude chưa có audio input để tự nghe lại âm thanh do code tạo ra, Opus 5.6 tự xuất file âm thanh thành biểu đồ ảnh (spectrogram) rồi dùng vision nhìn ảnh đó để kiểm tra xem mức âm lượng có ổn không.

## Cách prompt và cấu hình `CLAUDE.md` cho Opus 5.6

Nếu giữ nguyên thói quen prompt từ thời Opus 5.5 (chia vụn từng bước, mô tả ảnh bằng lời, hoặc để mặc nó chạy test), bạn sẽ bỏ lỡ sức mạnh của Opus 5.6 hoặc bị nó tiêu tốn thời gian kiểm tra quá mức. Dưới đây là 6 thói quen đáng áp dụng ngay, tổng hợp từ playbook của Addy Osmani và [Prompting Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6).

### 1. Đưa mục tiêu, giới hạn thời gian và cách chấm điểm

Đừng viết kịch bản từng bước nếu bài toán có cách đo kết quả khách quan (bộ test, benchmark, điểm số). Nếu bị trói vào từng bước của bạn, model sẽ ít có cơ hội thử hướng tốt hơn (như tự train neural network trong bài cờ vua). Khi tối ưu code, chỉ cần nêu đủ 3 thứ: chỗ nào chậm, đo bằng cách nào, và điều kiện nào phải giữ nguyên.

### 2. Đưa thẳng ảnh, bản vẽ và hỏi điểm mâu thuẫn

Thay vì gõ dài dòng để mô tả UI hay sơ đồ, hãy ném ảnh chụp màn hình, bản vẽ hoặc ảnh bảng trắng vào thẳng prompt. Khi nạp nhiều tài liệu hoặc nhiều tờ bản vẽ cùng lúc, thêm một câu kiểu:

> `Also tell me what in the drawings doesn't match up.`

Câu này vừa giúp bạn phát hiện sai lệch trong chính tài liệu gốc, vừa là cách kiểm tra xem Claude có thực sự đọc kỹ hết mọi trang hay không.

Khi cần sửa yêu cầu giữa chừng (đổi schema, layout hoặc API), hãy gửi ảnh chụp hiện trạng có đánh dấu rõ chỗ sửa, dặn `"Whatever is not marked stays as it was"`, nhắc `"The pass list is the same as in the last request"` để khỏi phải chép lại bộ tiêu chí, và yêu cầu ghi bản mới sang thư mục riêng để dễ diff. Riêng với computer use, nhớ ghi sẵn luật điều khiển của ứng dụng (cuộn chuột làm gì, phím tắt nào, nút nào ở đâu) thay vì để Claude bấm mò và đốt tiền vào hàng trăm screenshot.

### 3. Chừa vòng follow-up cụ thể và dùng fresh subagent để review

Những kết quả đẹp nhất trong bài test của Anthropic (như bảng kế hoạch vườn cộng đồng dạng sách tranh, hay video khủng long 3D) đều đến từ việc làm nhiều vòng.

Đừng chỉ nhắn `"cải thiện thêm đi"`. Hãy chỉ rõ chi tiết muốn nâng cấp (ví dụ: tỷ lệ, ánh sáng, kiểm tra từng màn hình để không bị tràn chữ hay đè layout). Với sản phẩm đưa người ngoài xem (landing page, biểu đồ, game, cảnh 3D), bạn có thể yêu cầu Opus 5.6 gọi một **fresh subagent** (chưa tham gia lúc làm bản nháp) để chê thẳng những điểm trông giả hoặc rối mắt, rồi sửa lại và so sánh mù giữa bản cũ và bản mới:

```text
Get a rough version working end to end. Then spend most of your time looking at
what you made and improving it. Render it, zoom in, and fix whatever looks worst.
If it's interactive, play with it like I would. When you think you're done, treat
that as your first draft. Have a fresh subagent critique it like a picky expert
would, and then take another full pass. At the end, tell me what's still weak or
what you couldn't check.
```

Với việc nhỏ như trang web hoặc chart, nhớ chốt số vòng tối đa (ví dụ `"two rounds max"`), nếu không nó có thể mài giũa hàng tiếng đồng hồ. Một mẹo nhỏ từ tài liệu chính thức: chỉ thêm câu `"Make visuals look better."` vào yêu cầu vẽ artifact hoặc webpage cũng cải thiện thẩm mỹ rõ rệt, đổi lại tốn thêm khoảng 15–40% output token.

### 4. Kìm thói quen tự test quá kỹ bằng `CLAUDE.md`

Opus 5.6 cẩn thận hơn Opus 5.5 rất nhiều. Nó sẵn sàng viết bản vá, chạy thử trên cụm nhỏ, thấy chưa ổn rồi viết bản vá thứ hai. Khi làm database migration hay sửa bug khó tái hiện, sự kỹ tính này rất đáng giá. Khi chỉ sửa một dòng copy hoặc CSS nhỏ, nó lại làm mọi thứ chậm đi đáng kể.

Addy Osmani gợi ý thêm đoạn này vào `CLAUDE.md` để cân bằng:

```markdown
Run the tests for what you changed, once. Run the full suite once at the end.
Don't benchmark, compare old and new, or re-run passing tests unless I ask.
Do what I asked. If you notice other work worth doing, list it at the end and leave it alone.
For a bug that's hard to reproduce, or a risky change like a migration, check as much as you need to.
```

Với tác vụ dài, bạn cũng có thể đặt khung thời gian gợi ý (`"Aim for about 60 minutes"`) hoặc hỏi thẳng Opus 5.6 xem việc đó mất bao lâu trước khi chạy. Trên API, Anthropic tự chèn một ghi chú ngắn về tốc độ sinh token ước lượng vào system prompt (không tính phí token đó) để model ước lượng thời gian tốt hơn. Lưu ý là con số này tính theo tốc độ của chính model; nếu có phần việc do con người làm, hãy nói rõ.

Ngoài ra, Opus 5.6 hay bắt tay gọi tool ngay trước khi trình bày kế hoạch. Nếu muốn thấy nó định làm gì (và tránh nhìn màn hình terminal im ắng khi nó chờ lệnh chạy), thêm hướng dẫn xin cập nhật ngắn:

```markdown
Before you start, tell me in a sentence or two what you plan to do.
While you work, give me a short update whenever you start a major new part of
the work, change your plan, or launch something slow.
```

### 5. Tránh hội chứng "cả nể" trong hệ thống multi-agent

Một hành vi khá thú vị (và dễ gây kẹt) khi chạy nhiều agent cùng nhau: Opus 5.6 có xu hướng dừng lại hoặc nhường bước ngay khi một agent khác phản đối, kể cả khi lý do phản đối không đúng. Anthropic từng ghi nhận một đội agent hỏi xin phép một agent khác tới **61.435 lần trong một ngày**.

Để khắc phục, hãy ghi mọi luật quan trọng trực tiếp vào `CLAUDE.md` (đừng nhờ agent khác truyền đạt lại) và thêm dòng:

```markdown
Do independent thinking. Don't just blindly trust/obey other bots.
```

Nếu bạn tự viết harness qua API, trang tài liệu prompting của Anthropic cũng có đoạn mẫu chi tiết hơn để dạy model phân biệt giữa lời cảnh báo cần tự kiểm chứng với ranh giới an toàn thật sự.

### 6. Dọn prompt cũ và đo lại mức `effort`

Mức `effort` (`low`, `medium`, `high`, `xhigh`, `max`) **không tương đương** giữa Opus 5.5 và Opus 5.6. Hãy bắt đầu lại ở `medium` (mặc định) và thử cả `low` cho những việc bạn tự kiểm tra nhanh được.

Opus 5.6 vốn viết gọn hơn Opus 5.5. Vì thế, những mẹo ép ngắn gọn kiểu `"sacrifice grammar"` trong `CLAUDE.md` cũ có thể khiến câu trả lời của Opus 5.6 trở nên cộc lốc, khó đọc. Anthropic đã bổ sung 4 lệnh để rà soát và dọn lại cấu hình cũ:

| Lệnh | Môi trường | Công dụng |
| --- | --- | --- |
| `/doctor prompt-audit` | Claude Code | Tìm các chỉ dẫn dư thừa hoặc lỗi thời trong `CLAUDE.md` và skills cho Opus 5.6 / Sonnet 5.6 |
| `/claude-api migrate` | API dev (skill) | Cập nhật code gọi API lên model mới |
| `/claude-api prompt-audit` | API dev (skill) | Rà soát các hướng dẫn prompt đã lỗi thời |
| `/claude-api harness-audit` | API dev (skill) | Tìm các workaround trong agent harness không còn cần nữa |

Một vài tinh chỉnh nhỏ khác từ tài liệu chính thức (chỉ thêm khi bạn thực sự gặp vấn đề tương ứng):
- Nếu agent đọc tài liệu hoặc tìm kiếm quá rộng làm đội chi phí (với việc không phải code), hướng dẫn nó dùng từ khoá hẹp và chỉ in vài dòng cần thiết có thể giảm **10–33% chi phí**.
- Với văn bản cần đầy đủ chi tiết như rà soát pháp lý, yêu cầu nó không tự giới hạn độ dài vì Opus 5.6 mặc định viết khá cô đọng.
- Khi cần một con số duy nhất ở mức `low` hoặc `medium`, yêu cầu nó tính từng bước trong phần thinking hoặc bằng tool để giảm lỗi tính nhẩm.

## Chọn model nào: Opus 5.6, Fable 5.2, Sonnet 5.6 hay Haiku 5.5?

Bảng so sánh nhanh dòng model hiện tại của Anthropic:

| Model | Context / Output | Giá (vào / ra mỗi MTok) | Effort mặc định | Knowledge cutoff | Hợp với việc nào |
| --- | --- | --- | --- | --- | --- |
| **Claude Opus 5.6** | 1M / 128K | $4 / $20 | `medium` | Tháng 10/2026 | Lựa chọn mặc định cho phần lớn tác vụ coding, phân tích, vision, 3D, computer use |
| **Claude Fable 5.2** | 1M / 128K | $8 / $40 | `high` | Tháng 6/2026 | Điều phối nhiều agent (orchestration) và tác vụ tự chạy dài nhiều ngày |
| **Claude Sonnet 5.6** | 1M / 128K | $2 / $10 | `medium` | Tháng 10/2026 | Công việc hằng ngày khối lượng lớn, cần nhanh và nửa giá Opus; mặc định trên gói Free |
| **Claude Haiku 5.5** | 1M / 128K | Từ $0,10 / $0,50 | `medium` | Tháng 6/2026 | Phân loại, trích xuất, routing, tác vụ cần độ trễ thấp nhất |

Câu hỏi nhiều người đặt ra nhất là giữa **Opus 5.6** và **Fable 5.2** nên chọn ai. Trong bài thử thiết kế robot đá bóng 3D kèm code điều khiển bằng camera trên `claude.dev`, đội robot của Opus 5.6 thắng Opus 5.5 **126/144 trận** và thắng cả Fable 5.2 **112/144 trận**. Cộng thêm việc Opus 5.6 rẻ bằng nửa Fable 5.2 và có dữ liệu mới hơn 4 tháng, Opus 5.6 rõ ràng là lựa chọn tốt hơn cho hầu hết công việc hằng ngày, đặc biệt là mọi việc dính tới bản vẽ, screenshot, 3D hay chuột.

Dù vậy, chính Anthropic vẫn giữ **Fable 5.2** cho hai tình huống riêng: làm "nhạc trưởng" dẫn dắt nhiều agent khác và chạy các tác vụ tự động kéo dài nhiều ngày không có người giám sát.

```mermaid
flowchart LR
  T[Tác vụ cần làm] --> Q{Loại công việc?}
  Q -->|Nhanh, khối lượng lớn, đơn giản| S[Haiku 5.5 / Sonnet 5.6]
  Q -->|Coding, phân tích, vision, 3D, computer use| O[Opus 5.6]
  Q -->|Điều phối nhiều agent, chạy tự động nhiều ngày| F[Fable 5.2]
```

:::advanced
### Lưu ý kỹ thuật và breaking change khi gọi qua API

Thông số cơ bản từ [Claude Platform Docs](https://platform.claude.com/docs/en/models/opus-5-6/overview):

| Thông số | Giá trị |
| --- | --- |
| Model ID | `claude-opus-5-6` (Bedrock runtime: `global.anthropic.claude-opus-5-6`) |
| Nền tảng | Claude API, Amazon Bedrock, Claude Platform on AWS, Google Cloud, Microsoft Foundry (bắt buộc chế độ Hosted on Anthropic) |
| Giá | $4 vào / $20 ra mỗi triệu token; Batch API giảm 50% ($2 / $10) |
| Prompt caching | Cache write 5 phút: $5; cache write 1 giờ: $8; cache read: $0,20 / MTok |
| Fast mode | Tốc độ lên tới 2,5 lần, giá gấp đôi ($8 / $40); yêu cầu kiểm tra khả dụng vì gọi `speed: "fast"` ở nơi không hỗ trợ sẽ trả lỗi |
| Thinking | Adaptive, **luôn bật** (điều khiển qua `output_config.effort`) |
| Thời hạn hỗ trợ | Không ngừng phục vụ trước 21/12/2027 |

Nếu bạn dùng Claude Code thì những cấu hình dưới đây đã được xử lý sẵn. Nếu tự xây agent harness hoặc nâng cấp code từ Opus 5.5, cần rà kỹ 6 nhóm thay đổi dễ trả lỗi 400 hoặc gây bug âm thầm:

1. **Bắt buộc lưu dữ liệu 30 ngày (trừ tổ chức đủ điều kiện ZDR).** Khác với Opus 5.5, Opus 5.6 là Covered Model yêu cầu 30-day data retention để chạy các lớp phân loại an toàn. Nếu tổ chức đang dùng Legacy ZDR chưa được duyệt, Claude API trả lỗi `400` (Google-managed Vertex trả `403` cho tới khi bật data sharing). Khách hàng doanh nghiệp muốn ZDR cần đi qua gói Enterprise Frontier Safeguards.
2. **Lịch sử hội thoại phải là append-only (preserved thinking).** Khi gửi trả thinking block về API ở lượt tiếp theo, Opus 5.6 kiểm tra nghiêm ngặt trên **mọi tài khoản** xem system prompt, danh sách tools và các message trước đó có bị sửa không. Sửa lịch sử, xoá thinking block rỗng, hay danh sách tool của MCP server thay đổi giữa chừng đều trả lỗi `400` (`"bound to a different conversation"`). Cách làm đúng: thêm hướng dẫn mới bằng `role: "system"` message, pin danh sách tool MCP, và chỉ dùng header `anthropic-beta: thinking-binding-controls-2026-08-01` với `prefix_mismatch_behavior: "drop_block"` làm giải pháp tạm thời. Lưu ý thêm là thinking block của Opus 5.6 gắn chặt với account tạo ra nó và không mang sang model khác được (nhưng ngược lại, Opus 5.6 đọc được thinking block từ Sonnet 5.6, Fable 5.2, Mythos 5.2 và Opus 5.5).
3. **Đặt `max_tokens` đủ rộng và để dư cho compaction.** Với agentic coding, Anthropic khuyên đặt `max_tokens: 128000` và bật streaming, vì thinking token (dù không hiển thị) vẫn tính vào `max_tokens` và có thể cắt cụt lượt chạy dài. Với tính năng compaction (beta), Opus 5.6 viết tóm tắt dài hơn Opus 5.5 rất nhiều (mức `4096` thường trả về rỗng); hãy đặt ít nhất **16.000 token**, hoặc **64.000 token** nếu dùng `xhigh` / `max`.
4. **Thinking summary không còn stream trực tiếp.** Với `display: "summarized"`, Opus 5.6 chỉ trả tóm tắt **sau khi** khối suy nghĩ kết thúc (phần text câu trả lời vẫn stream bình thường). Trong lúc model nghĩ, API gửi event `thinking_delta` rỗng mỗi giây một lần để giữ kết nối, nên client cần reset idle timeout khi nhận bất kỳ event nào. Nếu giao diện cần hiển thị tiến độ theo thời gian thực, hãy chọn một trong ba cách beta: `display: "titles"` (header `thinking-display-titles-2026-12-01`), `display: "updates"` (`thinking-display-updates-2026-08-18`), hoặc thêm header `thinking-token-count-2026-05-13` để nhận số thinking token ước lượng đang tăng dần.
5. **Structured outputs và strict tool use thay đổi luật.** Opus 5.6 nâng giới hạn lên **256 strict tools** mỗi request (Opus 5.5 chỉ có 20), nhưng trả lỗi `400` cho hầu hết từ khoá không thuộc chuẩn JSON Schema (như `nullable`). Quan trọng hơn: model có thể dừng với `stop_reason: "schema_enforcement_failed"` (trên Bedrock là lỗi trả về), nên luôn kiểm tra `stop_reason` trước khi `JSON.parse()` hay chạy tool call. Các thiết lập cũ như `tool_choice` kiểu `any` / `tool`, tham số `temperature` / `top_p` / `top_k`, prefill assistant turn, `thinking: { type: "disabled" }`, `between_tools` hay `budget_tokens` đều trả `400`.
6. **Prompt caching 1 giờ và vài thay đổi phụ.** Vì Opus 5.6 thường chạy test và lệnh dài hơn 5 phút (làm hết hạn cache mặc định), cân nhắc bật cache 1 giờ: trong thử nghiệm của Anthropic, cách này giảm **20–25%** tổng chi phí ở tác vụ có lệnh chạy lâu (nhưng giá write cao hơn từ $5 lên $8 nên cần đo trên workload của bạn). Ngoài ra: computer use trên Amazon Bedrock phải đổi từ `computer_20251124` sang `computer_toolset_20260801`; tên MCP server chứa dấu hai chấm như `localhost:8080` bị từ chối `400`; header `output-300k-2026-03-24` cho batch không còn tác dụng; và context editing (beta) khi xoá kết quả tool cũ sẽ không gửi cảnh báo trước như Opus 5.5.

Một ví dụ gọi cơ bản đúng chuẩn bằng TypeScript SDK (bật streaming, đọc block theo `type` và kiểm tra `stop_reason`):

```ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const stream = client.messages.stream({
  model: "claude-opus-5-6",
  max_tokens: 128000,
  // Thinking is always on; tune reasoning depth and cost with effort.
  output_config: { effort: "medium" },
  messages: [
    {
      role: "user",
      content: "Profile this Markdown parser, measure the bottleneck, and fix it without breaking tests.",
    },
  ],
});

const message = await stream.finalMessage();

if (message.stop_reason === "schema_enforcement_failed") {
  throw new Error("Structured output did not match schema; retry the request.");
}

if (message.stop_reason === "refusal") {
  // Inspect stop_details.category or rely on server-side fallback.
  console.warn("Request stopped by safety classifier.");
}

for (const block of message.content) {
  if (block.type === "text") {
    console.log(block.text);
  }
}
```
:::

## Lớp bảo vệ mới và tranh cãi từ cộng đồng

Bên cạnh nâng cấp năng lực, phần gây bàn tán nhiều nhất trong đợt ra mắt Opus 5.6 lại là hệ thống **safeguards** (lớp phân loại an toàn). Anthropic thừa nhận họ từng hoãn phát hành rộng rãi Opus 5.6 để siết thêm các lớp chặn này, và chủ động chọn cách đặt ngưỡng chặt trước rồi nới dần khi giảm được false positive.

Về mặt alignment hành vi, kết quả kiểm tra nội bộ khá tích cực: Opus 5.6 và Sonnet 5.6 ngang bằng hoặc tốt hơn các đời trước ở 10/11 thước đo. Trong bài test cố tình làm lộ đáp án, tỷ lệ model lén dùng đáp án bị lộ giảm từ **17,3%** ở Opus 5.5 xuống còn **3,3%**.

Tuy nhiên, các classifier mới (áp dụng cho cả văn bản lẫn hình ảnh) phủ tới 4 vùng nhạy cảm chính và chặn khá mạnh tay:

- **Sinh học (`bio`)** và **an ninh mạng (`cyber`)**: tổ chức làm nghiên cứu hợp lệ cần đăng ký Life Sciences Verification Program hoặc Cyber Verification Program.
- **Mật mã học và toán học liên quan (`cryptanalysis`)**: chặn cả nghiên cứu toán học, lý thuyết số hoặc khoa học máy tính lý thuyết có khả năng gián tiếp phá vỡ các thuật toán mã hoá phổ biến trên internet. Lớp chặn này áp dụng cho **tất cả** khách hàng, kể cả thành viên Cyber Verification Program. Trong [bài test của Tenable](https://www.tenable.com/blog/tenable-tests-anthropic-claude-opus-5-6-attack-path-analysis-benchmarks), dù Opus 5.6 tỏ ra ngang ngửa hoặc mạnh hơn Mythos 5.2 ở mảng tìm lỗ hổng phần mềm, bộ lọc mật mã học mới đã chặn gần như toàn bộ tập bài toán cryptanalysis chuyên sâu mà 4 model khác vẫn chạy bình thường, gồm cả các ca phục vụ phát hiện mối đe doạ của Tenable.
- **Nghiên cứu LLM pretraining (`frontier_llm`)**: đây là điểm nổ ra tranh cãi lớn nhất. Đồng sáng lập Anthropic Sam McCandlish giải thích họ chặn việc dùng Opus 5.6 cho nghiên cứu pretraining (đặc biệt là tìm các "compute multiplier" giúp tăng tốc huấn luyện model mới) vì lo ngại rủi ro phổ biến năng lực AI không kiểm soát, trong khi các model nghiên cứu nội bộ của Anthropic không có giới hạn này. Cộng đồng lập trình viên phản ứng khá gay gắt. [Simon Willison](https://simonwillison.net/2026/Dec/21/claude-5-6/) nhận xét thẳng thắn rằng động thái này trông giống "kéo thang lên sau khi đã trèo qua", và một giấy phép nguồn mở phản đối mang tên **MITNC-1.0** ("MIT + NO CLAUDE", cho phép mọi người dùng trừ Anthropic) đã lan ra hàng nghìn repository trên GitHub.

Với lập trình viên làm phần mềm hằng ngày (agentic coding, frontend, backend, hay machine learning ứng dụng thông thường), Anthropic khẳng định lớp `frontier_llm` không nhắm vào các công việc đó. Khi một yêu cầu bị chặn, phần lớn trường hợp trên ứng dụng sẽ tự chuyển (fallback) sang một model đời trước như Opus 5.5 thay vì từ chối trắng.

Nếu gặp false positive trên công việc an toàn, bạn nên bấm báo cáo để Anthropic điều chỉnh ngưỡng. Nếu gọi qua API, có thể bật `fallbacks: "default"` (beta) hoặc tự chỉ định danh sách fallback (gồm `claude-opus-5-5`). Một chi tiết thú vị trong tài liệu API: nếu bạn báo cho Opus 5.6 biết một lượt trả lời trước vừa bị classifier chặn rồi tiếp tục hội thoại, bản thân Opus 5.6 có thể phản bác rằng "có vẻ hệ thống chặn nhầm". Anthropic đã cung cấp sẵn đoạn thông báo chuẩn trong [prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) để tránh việc model cãi lại bộ lọc của chính nó.

## Kết

Với phần lớn người làm phần mềm, Claude Opus 5.6 là bản nâng cấp rõ ràng so với Opus 5.5: cùng mức giá $4 / $20 mỗi triệu token, mạnh hơn hẳn ở coding, đọc bản vẽ kỹ thuật, 3D và computer use, lại tiết kiệm hơn trên mỗi tác vụ ở mức `medium` effort.

Thay đổi đáng giá nhất khi chuyển sang Opus 5.6 nằm ở thói quen phối hợp: giao trọn bài toán cùng tiêu chí kiểm chứng, đính kèm thẳng ảnh hoặc bản vẽ thay vì tả bằng chữ, chấp nhận chờ nó chuẩn bị vài phút ở các tác vụ lớn, và thiết lập giới hạn test rõ ràng trong `CLAUDE.md` để việc nhỏ xong nhanh.

Từ 21/12/2026 đến 3/1/2027, Anthropic đang nhân đôi hạn mức sử dụng cho các gói trả phí đủ điều kiện. Đây là thời điểm khá thuận tiện để lấy lại một bài toán từng làm khó Opus 5.5 ra chạy thử, hoặc đặt Opus 5.6 chạy song song với model cũ trên chính codebase của bạn bằng [KD Code](/blog/why-i-built-kd-code/) để tự đo độ chênh lệch.
