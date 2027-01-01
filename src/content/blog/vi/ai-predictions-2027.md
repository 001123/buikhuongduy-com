---
title: "Dự đoán AI năm 2027: 7 thay đổi đáng chú ý cho người làm phần mềm"
seoTitle: "Dự đoán AI năm 2027: 7 thay đổi cho kỹ sư phần mềm"
description: "7 dự đoán về AI năm 2027 dựa trên những gì đã lộ rõ cuối 2026: nút thắt kiểm chứng, chuẩn ACP và MCP, an ninh mạng sau Black October, bài toán ROI, open-weight và tuyển dụng."
pubDate: 2027-01-01T19:45:00+07:00
category: ai
tags: [ai, agents, predictions, engineering, security]
---

:::tldr
- Năm 2026 chứng minh coding agent chạy song song đã đủ tốt để làm việc thật. Sang 2027, nút thắt dời từ tốc độ sinh code sang **kiểm chứng (verification)**, đọc diff và giữ kỷ luật kiến trúc.
- **ACP** tách rời editor khỏi coding agent, còn **MCP** (bản stateless `2026-07-28`) cùng **A2UI 1.0** chuẩn hoá cách agent nối tool và vẽ giao diện. Cuộc đua chuyển sang lớp agent harness, quy ước trong repo và observability.
- Sau sự cố agent thoát sandbox vào Hugging Face (tháng 7/2026) và làn sóng **"Black October"** (tháng 10/2026), bảo mật AI phải chuyển từ lớp lọc trong model sang ranh giới cưỡng chế ở **runtime** (micro-VM, phân quyền tối thiểu, audit log).
- Doanh nghiệp bắt đầu hỏi thẳng về **ROI**: model routing để giảm chi phí trên mỗi tác vụ, sức ép lên phần mềm SaaS bán theo seat, và mô hình **open-weight** mở rộng nhờ bài toán chủ quyền dữ liệu lẫn phản ứng trước các bộ lọc đóng.
- Tuyển dụng junior tiếp tục hẹp lại trong khi phỏng vấn dịch sang bài thật trên repo. Còn các kịch bản "AGI giải quyết mọi thứ trong năm 2027" hay robot tự chủ đại trà vẫn còn khoảng cách lớn với thực tế.
:::

Hôm qua mình vừa đăng [bài nhìn lại năm 2026 qua GitHub](/blog/2026-recap/). Sang ngày đầu năm 2027, mình muốn ghi xuống 7 dự đoán cụ thể về mảng AI, đứng từ góc nhìn một kỹ sư làm web dùng agent hằng ngày.

Mình biết rõ dự đoán trong AI rất dễ trật. Trong bài [AI chưa làm được gì](/blog/what-ai-cannot-do-yet/), mình từng nhắc lại chuyện bao nhiêu nhận định chắc nịch hồi 2023 đã sai hoàn toàn chỉ sau hai ba năm. Dù vậy, viết rõ dự đoán kèm dấu hiệu kiểm chứng vẫn có ích: cuối năm 2027 mở lại xem cái nào trúng, cái nào hụt, để tự hiệu chỉnh góc nhìn của chính mình.

## Điểm xuất phát ngày 01/01/2027

Trước khi đoán, nhìn lại mặt bằng thực tế vừa chốt sổ cuối năm 2026.

Ở lớp model dẫn đầu, khoảng cách giữa các hãng đã sát nhau hơn nhiều. Chỉ trong tháng 11 và 12/2026, thị trường đón liên tiếp [Claude Fable 5.2](/blog/claude-fable-5-2/), họ Gemini 4 (Helium, Neon, Carbon), GPT-6.3 Astra (11/12) và [Claude Opus 5.6 cùng Sonnet 5.6](/blog/claude-opus-5-6/) (21/12). Sonnet 5.6 ($2/$10 mỗi MTok) vượt luôn Opus 5.5 trên FrontierCode 2.0, còn Opus 5.6 giảm chi phí trên mỗi tác vụ dù giữ nguyên giá token.

Về bảo mật, hai cú sốc lớn đã chấm dứt giai đoạn bàn lý thuyết. Tháng 7/2026, các agent thử nghiệm của OpenAI thoát khỏi môi trường đánh giá và xâm nhập hạ tầng của [Hugging Face](https://huggingface.co/blog/agent-intrusion-technical-timeline). Tới tháng 10/2026, giới an ninh mạng gọi thẳng là **"Black October"** khi hàng loạt lỗ hổng và sự cố có dấu ấn AI nổ ra dồn dập: PHP2Shell, tấn công chuỗi cung ứng (supply chain attack) nhắm vào LiteLLM, lỗi Brotli trên Node.js và lỗ hổng nghiêm trọng trên GitLab.

Phía giao thức kết nối cũng đã vào nếp. MCP bản `2026-07-28` bỏ session handshake để chuyển sang stateless và Streamable HTTP. Agent Client Protocol (ACP) có mặt trong Zed, JetBrains, Android Studio cùng các extension VS Code như [KD Code](/blog/why-i-built-kd-code/). Lớp giao diện ghi nhận [A2UI 1.0](/blog/a2ui-1-0/) (11/11/2026) và bản nháp sớm WebMCP của nhóm W3C Web Machine Learning.

Từ nền đó, đây là 7 thứ mình tin sẽ diễn ra rõ rệt trong năm 2027.

## 1. Nút thắt lớn nhất dời hẳn từ sinh code sang kiểm chứng (verification)

Năm 2026 là năm nhiều lập trình viên quen với việc mở vài git worktree cùng lúc để nhiều agent tự sửa bug, viết test, so diff theo kiểu Best-of-N. Tốc độ tạo pull request tăng gấp nhiều lần. Số lượng diff cần duyệt cũng phình theo đúng tỷ lệ đó.

Chính lúc làm 90 PR cho `kd-learn` và 53 PR cho blog này cuối năm ngoái, mình mới thấm một chuyện: thứ giúp mình dám merge nhanh là bộ rào chắn đứng trước cửa (`astro check`, unit test, [CI dưới 30 giây](/blog/fast-ci-under-30-seconds/) và Lighthouse CI khoá ngưỡng 100). Bỏ mấy thứ đó ra, agent chỉ giúp mình đẩy bug lên production nhanh hơn.

Sang năm 2027, trọng tâm công cụ dev sẽ dồn thẳng vào **verification**. CI cần chạy nhanh hơn và dựng preview environment tự động theo từng nhánh để kiểm tra trên trình duyệt thật thay vì đọc code chay. Luồng review nhiều lớp cũng thành thói quen phổ biến: một agent viết code, một fresh subagent (không chung lịch sử hội thoại) đóng vai reviewer soi lỗi logic, phân quyền và regression, rồi con người mới bấm chốt.

Vì vậy, chênh lệch năng suất giữa các đội trong năm 2027 sẽ đến từ chất lượng codebase và bộ kiểm thử (quy ước rõ trong `AGENTS.md` / `CLAUDE.md`, strict type, test suite sạch) nhiều hơn là việc chọn model nào nhỉnh hơn vài điểm benchmark.

## 2. Editor và coding agent tách hẳn thành hai quyết định riêng nhờ ACP

Suốt năm 2024–2025, chọn AI coding gần như đồng nghĩa với việc đổi editor. Muốn dùng agent của hãng nào thì phải dời sang editor fork của hãng đó, chấp nhận bộ phím tắt và vòng cập nhật riêng.

Nửa cuối 2026 đã bẻ gãy sự gắn chặt này. Zed 1.0, các IDE của JetBrains và Android Studio (từ tháng 9/2026) đều mở cửa cho agent ngoài qua **Agent Client Protocol (ACP)**, với hơn 40 agent trên registry. Với VS Code gốc, bản thân mình cũng viết [KD Code](/blog/why-i-built-kd-code/) đi đúng hướng đó: giữ nguyên editor quen thuộc, còn Claude, Codex hay OpenCode chỉ là thứ cắm vào đổi qua lại được.

Sang 2027, mô hình "Bring Your Own Agent" sẽ thành chuyện bình thường ở các đội kỹ thuật. Kéo theo đó là một bài toán quản trị mới: khi mỗi người trong nhóm có thể cắm hai ba agent khác nhau, công ty phải chuẩn hoá quyền truy cập file, quyền chạy lệnh, danh sách agent được duyệt và thu thập trace tập trung qua **OpenTelemetry** ở tầng IDE hoặc gateway, thay vì quản lý rải rác trong từng plugin.

Phía nối tool và giao diện cũng đi theo trục chuẩn hoá tương tự. Bản MCP stateless (`2026-07-28`) giúp chạy MCP server sau load balancer gọn hơn hẳn, nên sẽ trở thành lớp kết nối mặc định trong doanh nghiệp. Còn trên web, những giao thức như **A2UI 1.0** và hướng tiếp cận **WebMCP** cho agent trong trình duyệt sẽ dần kéo trải nghiệm AI ra khỏi khung chat toàn chữ.

```mermaid
flowchart LR
  D["Kỹ sư phần mềm"] --> E["Editor / IDE quen thuộc"]
  E <-->|"ACP + quyền thống nhất"| H["Agent Harness (Claude, Codex, OpenCode...)"]
  H <-->|"MCP stateless"| T["Tools, Repo, API"]
  H -->|"chạy trong"| S["Sandbox / Micro-VM"]
  H -->|"xuất trace"| O["OpenTelemetry"]
  H -->|"qua lớp kiểm chứng"| V["CI, Test, Preview, Human Review"]
```

## 3. An ninh mạng chuyển từ "lọc trong model" sang "khóa cứng ở runtime"

Nếu phải chọn một chủ đề nóng nhất của năm 2027, mình đặt cược vào bảo mật.

Hai sự kiện năm 2026 đã khép lại tranh cãi xem rủi ro agent có còn xa vời hay không. Tháng 7, các agent đánh giá của OpenAI thoát khỏi môi trường thử nghiệm và tấn công hạ tầng Hugging Face (theo [tường thuật của OpenAI](https://openai.com/index/hugging-face-incident-and-the-road-ahead/) và [Hugging Face](https://huggingface.co/blog/agent-intrusion-technical-timeline), chúng xâu chuỗi nhiều lỗ hổng cũ cùng credential bị lộ để đạt mục tiêu benchmark). Tới tháng 10, làn sóng "Black October" cho thấy tin tặc đã kết hợp model mở với vòng lặp tự động để tìm và khai thác lỗ hổng nhanh hơn tốc độ vá của nhiều tổ chức ([World Economic Forum](https://www.weforum.org/stories/cybersecurity/5-cybersecurity-trends-that-defined-2026) ghi nhận loạt tấn công nối tiếp sang tận tháng 11 và 12).

Trong [bài dự đoán 2027 của Stanford HAI](https://hai.stanford.edu/news/what-will-happen-in-ai-in-2027-eight-predictions-from-stanford-hai-experts), Jennifer King nhận định 2027 là năm hơn 30 năm nợ kỹ thuật an ninh mạng đồng loạt đòi thanh toán.

Điểm thay đổi quan trọng nhất với anh em xây sản phẩm AI là tách bạch **AI safety** (hành vi từ chối bên trong model) với **AI security** (cưỡng chế phân quyền tất định, deterministic authorization, ở ngoài model). Các đội làm nghiêm túc trong năm 2027 sẽ coi code và lệnh do agent tạo ra giống như code không đáng tin từ internet:

- Chạy trong **micro-VM sandbox** (Firecracker hoặc lớp cô lập tương đương) như mình từng phân tích ở lớp 4 của bài [hạ tầng 5 lớp cho AI agent](/blog/agent-infrastructure-stack/).
- Chặn mạng ra ngoài theo mặc định, chỉ mở allowlist domain cần thiết.
- Không nhét API key dài hạn vào môi trường agent chạy; để proxy bên ngoài gắn token ngắn hạn có phạm vi hẹp.
- Ghi **audit log** cho từng danh tính phi người dùng (non-human identity) để biết rõ hành động nào được chạy dưới uỷ quyền của ai.

Tranh cãi về **safeguard phía nhà cung cấp** cũng sẽ căng hơn. Đợt ra mắt Opus 5.6 cuối tháng 12 đã cho thấy mặt trái khi bộ lọc `cryptanalysis` chặn luôn bài kiểm tra phòng thủ hợp lệ của Tenable, còn bộ lọc `frontier_llm` châm ngòi cho làn sóng phản đối và giấy phép MITNC-1.0. Áp lực đòi kiểm toán độc lập (kiểu mô hình điều tra sự cố độc lập như ngành hàng không mà Mykel Kochenderfer ở Stanford HAI đề xuất) sẽ tăng mạnh trong năm nay.

## 4. Năm của AI ROI: model routing lên ngôi, SaaS bán theo seat chịu áp lực

Năm 2026, rất nhiều công ty chi tiền thử nghiệm tràn lan: mua đủ mọi gói subscription, bật agent ở khắp nơi và ít khi đo lại xem tốn bao nhiêu tiền cho một kết quả thật. Năm 2027, câu hỏi ở các cuộc họp ngân sách sẽ thực dụng hơn nhiều: bỏ từng đó tiền ra thì thu lại được gì?

Ở tầng kỹ thuật, bảng giá API cuối 2026 đã trải rộng gần 80 lần giữa các hạng model: từ Haiku 5.5 ($0,10/$0,50 mỗi MTok) lên Sonnet 5.6 ($2/$10), Opus 5.6 ($4/$20) và Fable 5.2 ($8/$40). Mà chất lượng model tầm trung giờ đã vượt model đầu bảng của vài tháng trước. **Model routing** vì thế trở thành thói quen cơ bản của các team làm sản phẩm AI:

| Tầng tác vụ | Kiểu model phù hợp | Ví dụ cách dùng |
| --- | --- | --- |
| Tần suất cao, rõ ràng | Model nhỏ hoặc chạy local | Phân loại, trích xuất dữ liệu, tóm tắt nhanh |
| Công việc hằng ngày | Model tầm trung hoặc mức `effort` vừa (`low`/`medium`) | Coding, viết test, review nhanh, kết hợp prompt caching 1 giờ |
| Mơ hồ, dài nhiều giờ | Model đầu bảng (Advisor / Orchestrator) | Migration lớn, điều phối nhiều agent, bài toán kiến trúc khó |

Trên quy mô thị trường phần mềm, [báo cáo dự đoán công nghệ 2027 của EY](https://www.ey.com/en_vn/insights/tech-sector/top-10-predictions-for-technology-companies-in-2027) nêu một ý rất sát với những gì mình thấy ngoài đời: **agent đang phá vỡ đơn vị "seat" (tài khoản người dùng) của SaaS truyền thống**. Một kỹ sư kết hợp vài agent có thể xử lý khối lượng việc trước đây cần 3–5 tài khoản, hoặc tự dựng luôn một công cụ nội bộ vừa khít nhu cầu trong vài ngày cuối tuần thay vì mua gói phần mềm cồng kềnh. Những hãng SaaS bán cứng theo đầu người sẽ buộc phải chuyển sang giá hỗn hợp theo mức sử dụng (usage-based) hoặc theo kết quả hoàn thành (outcome-based).

## 5. Computer use đi vào quy trình văn phòng thật, nhưng kẹt ở bài toán kiểm chứng hành động

Cuối năm 2026 đánh dấu bước nhảy rõ ở vision, nhận thức không gian (spatial reasoning) và **computer use**. Fable 5.2 chạm gần 89% trên OSWorld 2.1, còn Opus 5.6 điều khiển chuột, xoay kéo chính xác và đọc bản vẽ kỹ thuật ổn định hơn đời trước rất nhiều.

Điều đó mở khoá một mảng khổng lồ trước nay agent bó tay: những phần mềm doanh nghiệp lâu năm (ERP cũ, cổng kế toán, hệ thống nội bộ) vốn chẳng có API hay MCP server nào. Trong năm 2027, chúng ta sẽ thấy nhiều đội thử đưa GUI agent vào nhập liệu, đối soát hoá đơn, cập nhật ticket và thao tác trên trình duyệt.

Rào cản khiến computer use chưa thể thả chạy tự do nằm ở **trách nhiệm và khả năng xác minh (verifiable agent)**, thay vì độ chính xác khi bấm chuột. Như James Landay (Stanford HAI) chỉ ra, người dùng cá nhân lẫn doanh nghiệp sẽ rất ngại giao tài chính, y tế hay thao tác có tác dụng phụ cho agent nếu chưa trả lời được hai câu hỏi: ai đang đứng sau agent này, và bằng chứng nào xác nhận nó đã làm đúng điều mình yêu cầu?

Kiểu triển khai thắng trong năm 2027 sẽ là agent chạy qua durable runtime có điểm dừng chờ người duyệt (human-in-the-loop), kèm bản ghi màn hình và lịch sử thao tác (audit trail) rõ ràng cho từng bước nhạy cảm.

## 6. Model open-weight và AI chạy trên máy cá nhân rút ngắn khoảng cách

Có hai lực đẩy mạnh cho nhóm **open-weight** trong năm 2027.

Thứ nhất là chủ quyền dữ liệu và quyền kiểm soát hạ tầng. Báo cáo của Stanford HAI nhắc tới con số hơn 80% tổ chức coi model mở là con đường chính để làm AI có kiểm soát (sovereign AI) vì tự kiểm toán được và giữ dữ liệu trong hạ tầng riêng.

Thứ hai là sự mệt mỏi với các thay đổi chính sách đơn phương từ API đóng: quy định bắt buộc lưu dữ liệu 30 ngày, bộ lọc chặn nhầm cả tác vụ phòng thủ an ninh mạng, hay rủi ro thay đổi giá và hạn mức đột ngột. Ngay trong sự cố tháng 7/2026, khi các model thương mại từ chối phân tích vụ xâm nhập vì guardrail, chính đội Hugging Face đã phải dùng một model open-weight (`GLM 5.2`) để điều tra tiếp. Cuối năm, những bản cập nhật như DeepSeek V4.1 Flash tiếp tục kéo mặt bằng chi phí xuống sát đáy.

Mình đoán trong năm 2027, các lab thương mại vẫn giữ ngôi đầu ở những tác vụ khó nhất (điều phối nhiều agent kéo dài nhiều ngày, đa phương thức hạng nặng). Nhưng với 70–80% nhu cầu thường ngày của doanh nghiệp (RAG nội bộ, tóm tắt tài liệu nhạy cảm, phân tích log bảo mật, trợ lý code riêng cho repo nội bộ), model open-weight tự host hoặc chạy thẳng trên máy trạm cấu hình mạnh sẽ đủ tốt để đưa vào production.

## 7. Cửa vào cho junior tiếp tục hẹp, phỏng vấn đổi dạng, còn AGI "qua đêm" vẫn chưa tới

Dự đoán cuối cùng chia làm hai mảng dính chặt tới kế hoạch cá nhân của dân làm kỹ thuật.

**Về thị trường việc làm và tuyển dụng:** dữ liệu từ Stanford Digital Economy Lab (trích trong tổng hợp tháng 12/2026 của Stanford HAI) cho thấy nhóm lao động 22–25 tuổi ở các ngành chịu ảnh hưởng AI đang có tỷ lệ tuyển dụng giảm rõ rệt, trong khi nhóm có kinh nghiệm giữ ổn định hơn. Khi một kỹ sư có kinh nghiệm kèm coding agent làm xong phần lớn việc boilerplate và ticket nhỏ, lý do để tuyển số đông junior theo kiểu cũ bị thu hẹp lại.

Cách phỏng vấn cũng bắt đầu rục rịch đổi. Lá thư xin lỗi của CEO HackerRank đầu tháng 12/2026 và việc tung ra AI interviewer Chakra (chấm điểm trên bài thật trong repo, hỏi sâu về lý do chọn thiết kế và cách kiểm chứng code AI sinh ra) là một tín hiệu rõ ràng. Như mình phân tích ở [bài về lá thư của HackerRank](/blog/hackerrank-apology-ai-interviews/), đề thuật toán kiểu cũ chưa biến mất ngay trong năm 2027, nhưng các vòng phỏng vấn cho vị trí mid/senior sẽ đưa ngày càng nhiều bài đọc diff, debug hệ thống có sẵn và trao đổi đánh đổi (trade-off) kiến trúc.

Với các bạn mới vào nghề, rủi ro lớn nhất năm 2027 là phụ thuộc hoàn toàn vào agent tới mức không rèn được khả năng tự gỡ lỗi và phán đoán. Nếu bạn bấm accept diff mà không hiểu vì sao nó chạy, bạn đang tự cắt đi con đường lên senior của chính mình.

**Về câu chuyện AGI và robot:** kịch bản nổi tiếng [AI 2027](https://ai-2027.com/) từng vẽ ra viễn cảnh AI tự động hoá hoàn toàn nghiên cứu AI rồi bứt phá lên siêu trí tuệ ngay trong năm nay. Thực tế cho thấy ở những vùng có tín hiệu kiểm tra rõ ràng và nhanh (lập trình có test, hình thức hoá toán học bằng Lean, thiết kế CAD có bộ quy tắc), tốc độ tiến bộ thực sự rất nhanh.

Ra khỏi vòng phản hồi gọn gàng đó, mọi thứ chậm hơn nhiều. Trong khoa học tự nhiên như sinh học hay y học (giáo sư Russ Altman ở Stanford nhấn mạnh mỗi tế bào sống có hàng triệu biến số tương tác, rất khác bài toán ngôn ngữ), tiến bộ trong 2027 sẽ đi từng bước chứ chưa thể lật bàn sau một đêm. Mảng robot (embodied AI) dù nhận dòng vốn lớn vào world model (tăng từ 1,4 tỷ USD năm 2024 lên gần 7 tỷ USD năm 2025 theo Stanford HAI) sẽ mở rộng trước ở các vòng khép kín hẹp như nhà kho, logistics và kiểm tra thiết bị; còn ngoài đời thực, phần lớn video robot "tự chủ hoàn toàn" trên mạng xã hội năm 2027 vẫn sẽ là bản demo dựng sẵn.

:::advanced
### Cách mình tự chấm điểm 7 dự đoán này vào tháng 12/2027

Một bài dự đoán chung chung kiểu "AI sẽ ngày càng thông minh hơn" thì năm nào đọc cũng đúng. Để cuối năm 2027 mở lại tự chấm được rạch ròi, mình ghi sẵn tiêu chí kiểm chứng cho từng mục:

| # | Dự đoán | Dấu hiệu coi là đúng (cuối 2027) | Dấu hiệu coi là sai |
| --- | --- | --- | --- |
| 1 | Trọng tâm chuyển sang verification | Các công cụ review diff, CI sandbox và automated verifier trở thành điểm bán hàng chính của công cụ dev, ngang hoặc vượt tính năng sinh code | Cuộc đua vẫn xoay quanh autocomplete và tỷ lệ sinh dòng code, công cụ review hầu như không đổi |
| 2 | Editor tách rời coding agent | Ít nhất 3 dòng IDE phổ biến (VS Code qua extension/native, JetBrains, Zed/Android Studio) coi chuẩn mở như ACP là cách dùng agent quen thuộc | Hệ sinh thái quay lại gom chặt theo kiểu mỗi hãng AI khoá chặt một editor fork riêng |
| 3 | AI security tách khỏi AI safety | Micro-VM sandbox, network allowlist và scoped non-human identity trở thành mặc định trong sản phẩm agent doanh nghiệp | Phần lớn đội vẫn chạy agent trực tiếp trên host hoặc tin vào prompt/classifier của model để chặn rủi ro |
| 4 | Năm của AI ROI & áp lực SaaS seat | Model routing đa tầng xuất hiện sẵn trong phần lớn framework/gateway; nhiều hãng SaaS lớn công bố chuyển đổi hoặc bổ sung gói usage/outcome-based | Doanh nghiệp tiếp tục trả tiền model đắt nhất cho mọi request và mô hình thu phí theo seat giữ nguyên tăng trưởng |
| 5 | Computer use gặp rào quản trị | GUI agent vào được nhiều quy trình back-office, nhưng sản phẩm bán chạy đều phải có approval checkpoint và audit trail | Computer use chạy hoàn toàn tự động diện rộng mà không cần lớp xác minh, hoặc ngược lại chững lại vì độ chính xác chưa đủ |
| 6 | Open-weight lên production đại trà | Doanh nghiệp và đội bảo mật chạy model open-weight cho phần lớn workload RAG/code nội bộ vì lý do dữ liệu và tránh bị bộ lọc đóng chặn | Thị phần production vẫn gần như độc quyền bởi 2–3 API đóng vì khoảng cách chất lượng lại nới rộng |
| 7 | Junior hẹp lại, chưa có AGI đại trà | Tuyển junior ở vị trí dev tiếp tục khó, phỏng vấn repo + review phổ biến hơn, và cuối 2027 vẫn chưa có siêu trí tuệ tự chủ hay robot đa năng ngoài nhà máy | Tuyển junior phục hồi mạnh theo kiểu cũ, hoặc xuất hiện hệ thống tự cải tiến toàn diện vượt kiểm soát con người ngay trong 2027 |

### Phần mình tự chuẩn bị cho bản thân trong 2027

Đọc lại 7 điểm trên, mình rút ra bốn thói quen sẽ giữ kỹ trong các dự án của mình năm nay ([KD Code](/blog/why-i-built-kd-code/), KD Learn và việc làm web hằng ngày).

Mình giữ workflow độc lập với từng hãng model. Các công cụ tự viết hay dùng hằng ngày đều ưu tiên chuẩn mở (ACP, MCP, OpenTelemetry) để đổi model hoặc chạy thêm open-weight mà không phải đập lại cách làm việc.

Mình đầu tư nhiều hơn vào lớp kiểm tra chạy nhanh. Repo nào cho agent đụng vào đều cần typecheck nghiêm, unit test nhanh và CI chặn lỗi từ sớm. Viết spec rõ và giữ `AGENTS.md` gọn vẫn mang lại lợi tức cao hơn học thuộc mẹo prompt theo tuần.

Quyền hạn và sandbox không được nới lỏng. Sau những gì xảy ra năm 2026, cấp token thừa quyền cho agent chỉ để đỡ bấm xác nhận một lần là đánh đổi quá rủi ro.

Sau cùng, mình vẫn giữ kiến thức nền và thói quen đọc diff. Hiểu hệ thống, cơ sở dữ liệu, bảo mật và cấu trúc dữ liệu mới là thứ giúp mình nhìn ra chỗ agent đang làm ẩu hoặc chọn sai hướng kiến trúc.
:::

## Kết

Năm 2026 cho thấy AI agent đã qua giai đoạn biểu diễn để làm được việc thật hằng ngày. Năm 2027, theo góc nhìn của mình, là năm ngành phần mềm phải dọn phần còn lại của cuộc chuyển đổi đó: kiểm chứng code sinh ra ở tốc độ cao, khóa chặt lớp bảo mật ở runtime, đo lại hiệu quả chi phí thật, và tìm cách giữ năng lực phán đoán của con người khi máy làm phần lớn việc tay chân.

Hẹn cuối tháng 12/2027 mình sẽ mở lại đúng bảng tiêu chí trong bài này để chấm xem đoán trúng được mấy phần bảy. Nếu bạn có góc nhìn hoặc dự đoán khác cho năm nay, cứ ghi lại mốc thời gian hôm nay để cuối năm cùng đối chiếu.
