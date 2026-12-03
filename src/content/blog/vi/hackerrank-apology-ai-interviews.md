---
title: "Lời xin lỗi từ HackerRank, chương mới của phỏng vấn kỹ thuật"
seoTitle: "Lời xin lỗi từ HackerRank, chương mới của phỏng vấn"
description: "CEO HackerRank vừa viết thư xin lỗi vì đã góp phần biến phỏng vấn kỹ thuật thành nhiều tháng cày thuật toán, và chuyển sang chấm điểm bằng task thật trong repo cùng một AI interviewer tên Chakra. Đây là góc nhìn của mình, một ứng viên đang đi phỏng vấn, về vai trò của AI trong quy trình làm phần mềm."
pubDate: 2026-12-03T13:30:00+07:00
category: ai
tags: [ai, career, interview, agents]
---

:::tldr
- Vivek, CEO HackerRank, viết thư **"Sorry, we made you grind leetcode"**: thừa nhận họ đã góp phần biến phỏng vấn kỹ thuật thành nhiều tháng cày đề, ít liên quan tới công việc thật.
- Họ đổi ba thứ: đề bài thành **task thật trong repo**, tiêu chí chấm thành **khả năng dùng AI và óc phán đoán**, môi trường làm bài thành **IDE có agent**. Tất cả gói vào **Chakra**, một AI interviewer.
- Chakra hỏi lại ứng viên: *vì sao chọn cách này, muốn sửa gì, kiểm chứng code AI viết ra bằng cách nào*. Mình thấy đây là bộ câu hỏi đáng tự trả lời trước mỗi buổi phỏng vấn.
- Mình đồng ý với hướng đi, nhưng chưa bỏ ôn thuật toán: thư không nói rõ tỉ trọng mới, và phần lớn công ty mình gặp vẫn hỏi kiểu cũ.
:::

Mấy tuần nay mình ôn phỏng vấn khá kỹ, trong đó có thi đủ 3 chứng chỉ SQL trên HackerRank: [Basic](https://www.hackerrank.com/certificates/a5f9606eb957), [Intermediate](https://www.hackerrank.com/certificates/53b4465723da) và [Advanced](https://www.hackerrank.com/certificates/859d96040442) (mình có ghi lại cách ôn trong [bài về chứng chỉ SQL](/blog/hackerrank-sql-certification/)). Đậu cả 3 được vài hôm thì đọc được [thư của CEO HackerRank](https://www.hackerrank.com/writing/why-were-sorry), câu mở đầu là: "We're sorry we made you grind leetcode."

Hơi buồn cười. Nhưng đọc hết thì mình thấy bức thư chạm đúng vào câu hỏi mình từng trả lời chưa tốt ở một buổi phỏng vấn gần đây: **AI đóng vai trò gì trong quy trình làm phần mềm, còn con người làm gì?**

Bài này tóm tắt thư nói gì, rồi đến phần mình nghĩ, từ phía người đang đi xin việc.

## Thư nói gì

Thư ngắn, ký tên Vivek, co-founder và CEO của HackerRank. Câu xin lỗi được in cả lên billboard ở San Francisco.

Ý chính: HackerRank không nghĩ ra kiểu phỏng vấn thuật toán, nhưng họ "helped normalize" nó, tới mức xin việc thành ra nhiều tháng cày đề. Phỏng vấn kỹ thuật đã đi một chặng dài: câu đố mẹo, đọc code qua điện thoại, viết code trên bảng trắng, rồi tới đề kiểu LeetCode. Mỗi bước gần công việc thật hơn một chút. Nhưng theo chính lời họ, thứ được đo vẫn chủ yếu là ứng viên **chuẩn bị cho phỏng vấn tốt tới đâu**, chưa phải họ **làm ra phần mềm tốt tới đâu**.

Lý do đổi bây giờ là AI. Dev giờ lên kế hoạch cùng agent, build cùng agent, review đầu ra của agent. Kỹ năng quan trọng là biết lúc nào code đã ổn, lúc nào cần làm thêm một vòng, lúc nào nó sai.

Họ công bố ba thay đổi:

| | Trước | Sau |
| --- | --- | --- |
| Đề bài | Câu hỏi thuật toán | Việc thật trong repo code |
| Tiêu chí chấm | Code chạy đúng | Khả năng dùng AI và óc phán đoán |
| Môi trường làm bài | IDE | Môi trường phát triển có agent |

Tất cả gói vào **Chakra**, họ gọi là "agentic interviewer". Ứng viên nhận một bài toán sát thực tế, được dùng AI như khi đi làm. Làm xong, Chakra hỏi tiếp: "Why did you choose that approach? What would you change? How did you validate the AI-generated code?" Bên tuyển dụng nhờ vậy thấy được ứng viên giải bài **ra sao**, ngoài cái kết quả cuối.

Về thuật toán, thư nói nó vẫn có giá trị, vấn đề là tỉ trọng. Thư không nói tỉ trọng mới là bao nhiêu.

## Chỗ mình đồng ý

Công việc hằng ngày của mình giờ rất ít khi là "tự nghĩ ra thuật toán rồi gõ". Trang web bạn đang đọc là ví dụ gần nhất: phần lớn code do agent viết, mình viết yêu cầu, chuẩn bị ngữ cảnh trong `AGENTS.md`, đọc diff, chạy build, kiểm tra Lighthouse rồi mới merge. [KD Code](/blog/why-i-built-kd-code/) mình làm ra cũng vì muốn điều phối nhiều agent một lúc.

Trong cả quy trình đó, thứ quyết định chất lượng là mấy lần mình nói "chưa được, làm lại". Agent làm hiệu ứng hiện dần cho các thẻ trên trang chủ, nhìn rất mượt, nhưng lúc thẻ đang mờ thì công cụ kiểm tra accessibility báo lỗi tương phản. Agent thêm một độ đậm font cho đẹp, điểm performance trang chủ tụt từ 100 xuống 98. Những chỗ này không đề LeetCode nào đo được.

Nên khi HackerRank nói thứ cần chấm là **judgment**, mình thấy họ nói đúng.

## Ba câu hỏi của Chakra, mình tự trả lời thử

Mình lấy ba câu của Chakra làm bài tập, áp vào một việc mình đang làm thật: thêm sticky comment chứa link preview Cloudflare cho mỗi PR của repo này.

**Vì sao chọn cách này?** Workflow deploy đã có sẵn URL preview. Mình chỉ cần một bước nữa để comment URL đó lên PR, dùng `GITHUB_TOKEN` có sẵn. Không thêm secret, không thêm dịch vụ ngoài. Comment được cập nhật tại chỗ thay vì spam mỗi lần push.

**Muốn sửa gì?** Nếu làm lại, mình sẽ tách phần tìm comment cũ ra thành một action riêng để repo khác dùng lại. Lúc đó mình chọn để chung cho nhanh.

**Kiểm chứng code AI viết bằng cách nào?** Mở một PR thử, push hai lần, xem comment có được sửa đè hay bị nhân đôi. Đọc kỹ phần quyền (`permissions`) trong workflow vì đó là chỗ agent hay cấp dư.

Trả lời xong mới thấy: câu thứ ba khó nhất, và cũng là câu mình hay trả lời chung chung nhất ("thì mình review lại"). Nhà tuyển dụng muốn nghe **cụ thể bạn đã kiểm tra cái gì**.

## AI làm gì, người làm gì

Đây là phần mình từng nói lúng túng khi phỏng vấn, nên viết ra đây cho gọn. Cách mình đang làm thật, theo từng giai đoạn:

| Giai đoạn | AI làm | Mình làm |
| --- | --- | --- |
| Làm rõ yêu cầu | Đặt câu hỏi, liệt kê trường hợp biên | Chốt phạm vi, quyết định cái gì không làm |
| Thiết kế | Đề xuất vài phương án kèm đánh đổi | Chọn phương án, chịu trách nhiệm về lựa chọn đó |
| Viết code | Phần lớn code và test | Chuẩn bị ngữ cảnh, quy ước, chia việc nhỏ |
| Review | Rà lỗi thường gặp, đề xuất sửa | Đọc diff, nhất là phần quyền, dữ liệu, bảo mật |
| Kiểm thử | Viết và chạy test, chụp màn hình | Thử trên thiết bị thật, quyết định đủ tốt chưa |
| Release | Chạy CI, soạn mô tả PR | Bấm merge, theo dõi sau khi lên production |

Nói ngắn trong 30 giây: **AI làm phần lớn việc tay chân và đưa ra lựa chọn. Người chốt yêu cầu, chọn hướng, kiểm chứng và chịu trách nhiệm khi có sự cố.** Mình đã viết kỹ hơn về phần "chịu trách nhiệm" trong bài [AI chưa làm được gì](/blog/what-ai-cannot-do-yet/).

## Chỗ mình còn băn khoăn

Mình thích hướng đi này, nhưng có vài điểm thư chưa trả lời.

Thư không nói Chakra chấm "AI fluency" theo thang nào. Một ứng viên giao hết cho agent rồi giải thích trôi chảy, so với một người tự viết nhiều hơn nhưng nói vụng, ai được điểm cao hơn? Khi rubric chưa công khai, ứng viên lại phải đoán, và đoán đề thì lại sinh ra một kiểu "cày" mới.

AI phỏng vấn người cũng là chuyện cần thời gian để tin. Một interviewer người thật có thể hỏi lại khi thấy mình hiểu sai đề. Chakra làm được tới đâu thì phải thử mới biết.

Còn với người đi xin việc ở Việt Nam như mình, thực tế là phần lớn vòng kỹ thuật mình gặp vẫn có câu thuật toán hoặc bài test online. Một công ty đổi cách làm không có nghĩa thị trường đổi theo ngay. Mình vẫn giữ lịch ôn DSA, chỉ giảm bớt thời gian cho nó.

:::advanced
### Chuẩn bị cho vòng phỏng vấn "làm việc thật trong repo"

Nếu gặp kiểu phỏng vấn giống Chakra, hoặc bài take-home cho phép dùng AI, đây là những thứ mình tập:

- **Đọc repo trước khi gõ prompt.** Dành vài phút xem cấu trúc thư mục, script trong `package.json`, cách chạy test. Agent làm tốt hơn hẳn khi mình đưa đúng file vào ngữ cảnh, và người chấm thấy mình biết mình đang ở đâu.
- **Chia việc nhỏ, commit nhỏ.** Mỗi bước một mục tiêu rõ, chạy test xong mới sang bước tiếp. Lịch sử commit chính là bằng chứng cho cách mình suy nghĩ.
- **Nói ra tiêu chí "xong".** Trước khi giao cho agent, nói luôn: xong là khi test nào pass, trường hợp biên nào được xử lý. Đây là phần judgment mà người chấm muốn thấy.
- **Đọc diff như review code của đồng nghiệp.** Tìm những chỗ agent hay làm sai: bắt lỗi rồi nuốt mất, cấp quyền rộng hơn cần thiết, sửa cả file không liên quan, test chỉ kiểm tra lại đúng cái mock.
- **Giữ lại một lần từ chối.** Khi agent đề xuất thứ mình không dùng, ghi lại lý do. Lúc bị hỏi "muốn sửa gì", mình có sẵn câu trả lời thật.

Bài tập mình đang làm: lấy một issue thật trong repo cá nhân, đặt giới hạn 45 phút, vừa làm vừa nói to mình đang nghĩ gì, rồi tự trả lời ba câu của Chakra.
:::

## Kết

Mình không nghĩ LeetCode biến mất ngay. Nhưng khi chính công ty đã góp phần biến nó thành chuẩn chung giờ đứng ra xin lỗi, thì hướng đi đã khá rõ: vòng kỹ thuật sẽ ngày càng giống một buổi làm việc thật, có AI ngồi cạnh, và người phỏng vấn quan tâm tới cách mình **quyết định và kiểm chứng** nhiều hơn tốc độ gõ.

Với mình, việc cần làm từ hôm nay là tập nói rõ ràng mình đã kiểm tra code AI viết bằng cách nào. Câu đó mình từng trả lời chưa tốt. Giờ thì có bài này để ôn.
