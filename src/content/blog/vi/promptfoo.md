---
title: "Promptfoo: viết test cho prompt thay vì sửa rồi đoán"
seoTitle: "Promptfoo: test prompt và red team cho app LLM"
description: "Promptfoo là CLI mã nguồn mở (MIT) để đánh giá prompt, so sánh model và red team app LLM. Bài này giới thiệu nhanh cách nó hoạt động, một file config mẫu và khi nào nên dùng."
pubDate: 2026-11-29T14:30:00+07:00
category: ai
tags: [ai, llm, testing, evals, security, promptfoo]
---

:::tldr
- **[Promptfoo](https://www.promptfoo.dev/)** là CLI và thư viện mã nguồn mở (MIT) để **test prompt, so sánh model** và **red team** app LLM.
- Bạn viết một file `promptfooconfig.yaml`: prompt nào, model nào, test case nào, kết quả phải thoả điều kiện gì. Chạy `promptfoo eval` là có bảng so sánh.
- Phần red team tự sinh input tấn công (jailbreak, prompt injection, lộ dữ liệu...) cho **50+ loại lỗ hổng**.
- Chạy được trong CI. Promptfoo giờ thuộc OpenAI nhưng vẫn mở và dùng được với Claude, Gemini, Ollama...
:::

Làm app có LLM, mình hay rơi vào vòng lặp này: sửa prompt một chút, thử vài câu, thấy ổn, ship. Vài hôm sau một case khác hỏng mà không ai biết từ lúc nào. Đổi sang model rẻ hơn cũng vậy, không có số liệu thì chỉ đoán.

Promptfoo giải đúng chỗ đó. Nó biến prompt thành thứ có test, giống unit test cho code.

## Nó hoạt động thế nào

Ý tưởng đơn giản: **prompt × model × test case**. Promptfoo chạy mọi tổ hợp, chấm từng output theo điều kiện bạn đặt, rồi gom lại thành một ma trận.

Bắt đầu nhanh nhất là dùng ví dụ có sẵn:

```bash
npx promptfoo@latest init --example getting-started
cd getting-started
npx promptfoo@latest eval
npx promptfoo@latest view
```

`view` mở một trang web local: mỗi hàng là một test case, mỗi cột là một cặp prompt + model, ô nào fail được tô đỏ. Nhìn là biết model nào trả lời tốt hơn ở case nào.

## Một file config mẫu

Ví dụ mình muốn so sánh hai model cho việc tóm tắt bài blog:

```yaml
prompts:
  - "Tóm tắt bài sau trong 2 câu, tiếng Việt: {{article}}"

providers:
  - anthropic:messages:claude-sonnet-5-5
  - openai:gpt-6-luna

tests:
  - vars:
      article: file://posts/why-i-chose-astro.md
    assert:
      - type: icontains
        value: astro
      - type: javascript
        value: output.split(".").length <= 3
      - type: llm-rubric
        value: "Tóm tắt đúng ý chính, không bịa thông tin"
      - type: cost
        threshold: 0.002
```

Mấy loại assertion mình thấy hữu ích nhất:

- **Kiểm tra cứng**: `contains`, `equals`, `regex`, `is-json`. Rẻ, nhanh, không cần gọi thêm model.
- **Code tuỳ ý**: `javascript` hoặc `python`, trả về true/false hoặc điểm số.
- **Model chấm điểm**: `llm-rubric` dùng một LLM khác để chấm theo tiêu chí bằng lời. Hợp với output tự do như tóm tắt hay trả lời chat.
- **Chi phí và độ trễ**: `cost`, `latency`. Đổi model rẻ hơn mà vẫn qua hết test thì yên tâm đổi.

Promptfoo hỗ trợ hơn 60 provider: OpenAI, Anthropic, Google, Bedrock, Azure, model local qua Ollama, hay chính API HTTP của app bạn.

## Red team: tự tấn công app của mình

Đây là phần làm Promptfoo khác các tool eval thông thường. Chạy:

```bash
npx promptfoo@latest redteam setup
```

Một trang web hỏi app của bạn làm gì (ô **Purpose**), endpoint ở đâu, rồi cho chọn:

- **Plugin**: loại lỗi muốn tìm, ví dụ prompt injection, lộ thông tin cá nhân, nội dung độc hại, vượt quyền.
- **Strategy**: cách gói input tấn công, ví dụ hội thoại nhiều lượt hay encode để lách bộ lọc.

Sau đó `promptfoo redteam run` sinh hàng loạt input tấn công riêng cho app của bạn, bắn vào, chấm kết quả và xuất báo cáo theo mức độ rủi ro. Có sẵn preset bám theo OWASP LLM Top 10 và NIST.

Với app có RAG hoặc agent gọi tool, mình thấy phần này đáng thử nhất. Lỗi kiểu "người dùng chèn lệnh vào tài liệu và agent làm theo" rất khó tự nghĩ ra đủ case.

## Đưa vào CI

Eval chỉ có giá trị khi chạy thường xuyên. Promptfoo có GitHub Action chính thức, và `promptfoo eval` trả mã lỗi khác 0 khi test fail, nên gắn vào pipeline nào cũng được. Mỗi PR sửa prompt sẽ có kết quả so sánh trước và sau.

Promptfoo có cache output, nên chạy lại cùng test không tốn tiền gọi API lần nữa.

## Vài điều cần biết

- **"Chạy local"** nghĩa là tool và kết quả nằm trên máy bạn. Prompt vẫn được gửi tới provider bạn chọn, và `llm-rubric` cũng tốn một lượt gọi model.
- Phần red team mặc định dùng model của OpenAI để sinh input tấn công. Muốn dùng model khác thì cấu hình lại provider cho phần này.
- Promptfoo đã [về với OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/) năm 2026. Theo README, dự án vẫn mã nguồn mở và giữ giấy phép MIT.

## Khi nào nên dùng

Nếu app của bạn chỉ gọi LLM ở một chỗ nhỏ, vài test thủ công là đủ. Khi prompt bắt đầu có nhiều nhánh, khi bạn cân nhắc đổi model để giảm chi phí, hay khi người dùng thật có thể gõ bất cứ gì vào app, lúc đó nên có Promptfoo.

Mình nghĩ đây là một kỹ năng đáng có với dev làm app AI: biết đo prompt bằng số thay vì cảm giác. Nếu bạn quan tâm cách làm việc kiểu này, có thể đọc thêm [AI-Native là gì](/blog/what-is-ai-native/).

Tài liệu: [promptfoo.dev/docs](https://www.promptfoo.dev/docs/intro/) · Mã nguồn: [github.com/promptfoo/promptfoo](https://github.com/promptfoo/promptfoo)
