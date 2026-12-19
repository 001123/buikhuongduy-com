---
title: "Bun 1.5 có gì mới? Biên dịch AOT ra mã máy, có sẵn check/lint/fmt và chạy được test Vitest"
seoTitle: "Bun 1.5 có gì mới? bun compile AOT, check/lint/fmt, Vitest"
description: "Tóm tắt Bun 1.5 và những thứ mình chạy thử: bun compile biên dịch TypeScript ra mã máy (AOT), bộ ba bun check/lint/fmt có sẵn, bun test chạy file Vitest, thay 16 thư viện C/C++ bằng Rust và các breaking change cần xem trước khi nâng cấp."
pubDate: 2026-12-19T22:15:00+07:00
category: devops
tags: [bun, typescript, javascript, tooling, release]
---

:::tldr
- **`bun compile`** biên dịch TypeScript và JavaScript ra mã máy theo kiểu ahead-of-time (AOT), tận dụng chính type của TypeScript để tối ưu. Claude Code chuyển sang AOT giảm 40% RAM và 40% CPU. Thêm `--trim` giảm binary hello world xuống khoảng 20 MB.
- **Bộ công cụ tích hợp sẵn:** `bun check` (type-check theo TypeScript 7.1, nhanh hơn `tsc` 7.1 tới 3.7 lần), `bun lint` (1,048 rule, đọc luôn config ESLint và oxlint) và `bun fmt` (tương thích Prettier).
- **`bun test`** có sẵn module `"vitest"`, chạy được file test viết cho Vitest (gồm `vi.hoisted`, `vi.mock`, `test.extend`, `jsdom`/`happy-dom`) mà không cần cài gói `vitest`.
- **Thay 16 thư viện C/C++ bằng Rust** (nén gzip nhanh hơn 5.7 lần, Brotli tới 30 lần, `structuredClone()` tới 18 lần, Windows bỏ libuv). Server rảnh giảm 71–91% CPU.
- **Breaking change dễ đụng:** `Bun.serve()` và `bun build` mặc định chạy mode production; async assertion trong `bun test` bắt buộc phải có `await`; `vi.mock()` được hoist lên đầu file và không rò rỉ sang file test sau.
:::

Ngày 18/12/2026, đội Bun phát hành [Bun 1.5](https://bun.com/blog/bun-v1.5). Bài công bố gốc dài gần 90 phút đọc, gom toàn bộ thay đổi từ bản 1.4.0 đến 1.5.0.

Mình đọc hết, cài thử `bun` 1.5.0 trên Linux x64 để chạy vài lệnh thực tế (`bun compile`, `bun check`, `bun lint`, `bun test` với Vitest và `bun build --library`), rồi lọc lại những phần ảnh hưởng trực tiếp tới việc viết code và đẩy lên production.

## `bun compile`: biên dịch TypeScript và JavaScript ra mã máy (AOT)

Trước đây, `bun build --compile` đóng gói code JS cùng runtime và chạy bằng JIT. Mỗi lần bật process, engine vẫn phải parse, tạo bytecode và làm nóng JIT từ đầu.

Từ 1.5, `bun compile` biên dịch thẳng chương trình sang mã máy lúc build (ahead-of-time, AOT). Các package trên npm, CommonJS, `Proxy` hay kiểu `any` vẫn chạy bình thường.

```sh
bun compile ./server.ts
./server
```

Điểm thú vị là type của TypeScript cuối cùng cũng giúp code chạy nhanh hơn lúc runtime. `bun compile` chạy `bun check` trước, sau đó dùng thông tin type kết hợp phân tích luồng dữ liệu để xếp layout object trong bộ nhớ giống struct ở Go hay Rust. Với tagged union (như `{ kind: "circle"; r: number } | { kind: "square"; side: number }`), compiler kiểm tra một số nguyên trong header của object thay vì so sánh chuỗi `"circle"`.

Nếu dữ liệu thực tế lúc chạy khác với type khai báo (chẳng hạn dữ liệu từ `JSON.parse()`), chương trình tự rẽ sang nhánh chậm hơn để giữ đúng hành vi như khi chạy `bun run`, không ném lỗi bất ngờ. Muốn tìm chỗ nào bị chậm trong binary, chạy `bun compile ./main.ts --explain`, công cụ sẽ chỉ đúng dòng và gợi ý cách sửa.

### Số liệu thực tế và trade-off giữa AOT với JIT

Trường hợp chạy production đầu tiên đội Bun đưa ra là Claude Code (từ bản v2.1.339). Khi chuyển từ Bun JIT sang AOT:

- Giảm 40% RAM và 40% CPU.
- Khởi động nhanh hơn 20%, file binary nhẹ hơn 22%.

Dưới đây là vài mốc benchmark trên Linux x64 từ bài công bố (so với Bun JIT và Node.js 26.15):

| Ứng dụng | Startup (AOT / JIT / Node) | Peak RAM (AOT / JIT / Node) |
|---|---|---|
| Express | **22 ms** / 78 ms / 112 ms | **53 MiB** / 88 MiB / 98 MiB |
| Fastify | **22 ms** / 103 ms / 140 ms | **51 MiB** / 88 MiB / 178 MiB |
| Hono | **9 ms** / 22 ms / 104 ms | **36 MiB** / 56 MiB / 173 MiB |
| Prettier (CLI) | **19 ms** / 64 ms / 101 ms | **49 MiB** / 78 MiB / 87 MiB |

Một phép thử khá ấn tượng khác: biên dịch nguyên mã nguồn TypeScript 6 (`tsc`) bằng `bun compile` mà không sửa dòng code nào, rồi type-check repo Effect 4.1. Thời gian chạy giảm từ 17.9 giây (Bun JIT) và 18.2 giây (Node 26) xuống còn **5.2 giây** (1,052 MiB RAM), tiệm cận mức 4.0 giây của TypeScript 7.1 (Go) chạy đơn luồng.

Nhưng AOT có trade-off rõ ràng. Server chạy ngắn, CLI hoặc serverless lợi rất nhiều vì không tốn thời gian warm-up. Ngược lại, với server chạy lâu đã warm-up xong (sau 20 giây nhận tải), Bun JIT vẫn có thể nhỉnh hơn về CPU: trong bảng đo 100,000 request sau warm-up, Express bản AOT chậm hơn Bun JIT khoảng 11% (5.1s so với 4.8s), còn Fastify chậm hơn khoảng 20% (4.4s so với 3.6s). Đội Bun cũng khuyên tự đo lại với `--no-aot` trước khi chốt cho backend chạy dài ngày.

### Giảm dung lượng file với `--trim` và chia sẻ runtime

Mình thử biên dịch một file TypeScript nhỏ trên Linux x64 bằng 4 kiểu khác nhau của Bun 1.5.0:

| Lệnh | Dung lượng đo được | Ghi chú |
|---|---|---|
| `bun build --compile` (JIT) | 154 MiB | Kèm cả CLI và JIT |
| `bun compile` (AOT) | 70.8 MB | Bỏ sẵn CLI và JIT |
| `bun compile --trim` | 20.9 MB | Cắt bỏ 50 MB các API Bun/Node không dùng tới |
| `bun compile --no-compile-runtime` | 0.7 MB | Chỉ ghi file `.aot`, chạy qua `bun --aot-program-file` |

Với `--trim`, tên các API bị loại vẫn tồn tại nên mấy câu kiểm tra kiểu `typeof HTMLRewriter` không gãy; chỉ khi gọi thật mới ném `ERR_FEATURE_REMOVED` kèm hướng dẫn giữ lại. Còn chế độ `--no-compile-runtime` rất hợp khi chạy nhiều service trên cùng một máy: bài gốc đo 10 server chạy chung runtime tốn tổng cộng 65 MiB RAM, thay vì 228 MiB nếu mỗi server là một binary riêng. Điều kiện là máy chạy phải dùng đúng phiên bản Bun đã build.

### Vài giới hạn cần biết trước khi dùng `bun compile`

- Lỗi type sẽ làm hỏng build, và hiện chỉ build được cho đúng nền tảng (OS/CPU) đang đứng.
- Mặc định build theo mode production và không tự đọc `.env` hay `bunfig.toml`.
- `import()` động chỉ nạp được code có sẵn trong build (trừ khi bật `--aot-allow-code-from-disk`). File đọc bằng `node:fs` hay `Bun.file()` phải nhúng rõ bằng `--asset`.
- Không hook được module loader và không thay thế được phần lớn built-in method. Vì vậy các thư viện dựa vào auto-instrumentation như OpenTelemetry, macro hay breakpoint chưa chạy được với AOT.

## Bộ ba có sẵn: `bun check`, `bun lint`, `bun fmt`

Một điểm đáng chú ý trong hệ sinh thái JS năm nay là xu hướng gom toàn bộ toolchain vào một binary (như [Vite+ của VoidZero](/blog/vite-2026/)). Bun 1.5 đi cùng hướng đó với 3 lệnh tích hợp sẵn:

```sh
bun check  # type-check
bun lint   # lint
bun fmt    # format
```

Một lưu ý nhỏ mình gặp ngay khi thử trên repo blog này: nếu `package.json` đã có script tên `check`, `lint`, `fmt` hay `compile` (blog này có `"check": "astro check"`), gõ `bun check` sẽ chạy script của bạn. Muốn gọi lệnh tích hợp sẵn của Bun, truyền thêm `--no-script`.

### `bun check`: type-check nhanh theo chuẩn TypeScript 7.1

`bun check` là bản port từ `typescript-go`, đọc thẳng `tsconfig.json`, chạy đa nhân và không cần cài gói `typescript`. Bản 1.5 cập nhật lên chuẩn [TypeScript 7.1](/blog/typescript-7-1-rc/), có thêm chế độ incremental (`bun check -i`) và cờ `--no-follow-imports` cho pre-commit hook (nạp cả project nhưng chỉ báo lỗi ở các file bạn chỉ định).

| Dự án | `bun check` | `tsc` 7.1 | RAM (`bun check` / `tsc` 7.1) |
|---|---|---|---|
| Effect (905 file) | **0.86 s** | 3.22 s | **543 MiB** / 1,468 MiB |
| Playwright | **0.27 s** | 0.94 s | **278 MiB** / 589 MiB |
| Hono | **0.14 s** | 0.31 s | **109 MiB** / 177 MiB |

Ở chế độ incremental (`bun check -i`) trên 721 file của Playwright, lần chạy khi không có thay đổi tốn 9 ms (so với 270 ms của `tsc -i`), còn khi sửa signature của một hàm export tốn 113 ms (so với 1,055 ms). Bạn cũng có thể gắn `--check` vào `bun run`, `bun test` hay `bun build` để chặn ngay nếu có lỗi type.

Cần nhớ hai giới hạn: `bun check` chưa có language server nên editor vẫn cần TypeScript như cũ. Ngoài ra, khi mình chạy thử `bun check --no-script` trên repo Astro của blog này, nó quét 31 file mất 241 ms nhưng báo lỗi thiếu module ảo `astro:content`. Dù `bun check` đã hỗ trợ content mapper của TS 7.1 (qua `--runExternalCode`), các dự án Astro, Vue hay Svelte vẫn nên chờ plugin chính thức từ framework trước khi thay hoàn toàn `astro check`.

### `bun lint`: 1,048 rule, đọc luôn config ESLint và oxlint

`bun lint` mang sẵn 1,048 rule (ESLint, typescript-eslint, React/React Hooks/React Compiler, unicorn, import, jsx-a11y, Jest, Vitest, `bun:test`, Next.js, Markdown...). Nếu dự án chưa có file config, nó tự chạy bộ recommended, thấy `react` trong `package.json` sẽ tự bật thêm rules of hooks. Mình chạy `bun lint --no-script src` trên 28 file JS/TS của blog này, xong trong **8.57 ms**.

Có 62 rule cần thông tin type (`--type-aware`, ví dụ `no-floating-promises`). Vì dùng chung type checker với `bun check` ngay trong cùng process, nó không cần gọi `typescript` hay `oxlint-tsgolint`. Trên mã nguồn Effect (496 file) với config `recommendedTypeChecked` của `typescript-eslint`:

- `bun lint`: **0.64 giây**, 310 MiB RAM.
- ESLint 10.16 (`--concurrency=8`): 19.9 giây, 10,238 MiB RAM.
- So với oxlint 1.94 trên cùng config: nhanh hơn từ 1.6 lần (VS Code `correctness`) tới 5.1 lần (6 category, 11 plugin) và 4.1 lần với `--type-aware`.

`bun lint` đọc thẳng `eslint.config.*`, `.eslintrc.*`, `.oxlintrc.json` và `oxlint.config.ts`, giữ nguyên comment `eslint-disable`. Chạy `bun lint --doctor` sẽ liệt kê rule nào chạy native, rule nào vẫn phải nạp plugin JS từ `node_modules`, và gói nào có thể gỡ bỏ. Lưu ý rằng các plugin viết bằng JS vẫn chạy trên JS nên ít được tăng tốc hơn, chỉ nhận thông tin type cơ bản, và `bun lint` hiện cũng chưa có language server.

### `bun fmt`: tương thích Prettier

`bun fmt` tương thích ngược với Prettier (khớp từng byte trên 9,648 / 9,731 test case của Prettier 3.9.9), phần in JS được port từ `oxc_formatter`. Nó format được JS, TS, JSX, CSS/SCSS/Less, HTML, Vue, Svelte, JSON, YAML, TOML, Markdown, MDX và tích hợp sẵn plugin Tailwind, Svelte, `package.json` cùng sort import.

Trên repo của chính Prettier (2,615 file), `bun fmt --check` chạy hết 50 ms so với 9.8 giây của Prettier 3.10.2. So với oxfmt 0.81.0 trên Vite, redocly-cli và RSSHub, `bun fmt` nhanh hơn 2.8–4.2 lần. Kết hợp `--staged` cho cả hai lệnh, pre-commit hook rút gọn còn đúng một dòng thay cho `lint-staged`:

```sh
bun lint --staged --fix && bun fmt --staged
```

## `bun test` chạy trực tiếp test của Vitest

Từ 1.5, `"vitest"` trở thành built-in module trong Bun. File test có `import { test, expect, vi } from "vitest"` chạy được bằng `bun test` mà không cần cài `vitest` trong `node_modules`.

Số hàm trên `vi` tăng từ 15 lên 45, bổ sung hàng loạt tính năng trước đây khiến dev ngại chuyển từ Vitest sang Bun:

- `vi.mock()` và `jest.mock()` ở top-level được hoist lên trên `import`, hỗ trợ `vi.hoisted`, `importOriginal`, automocking, `__mocks__/`, `{ spy: true }` và `vi.resetModules()`.
- Hỗ trợ fixture với `test.extend`, `test.for`, `aroundEach`/`aroundAll`.
- Các assertion mới như `expect.soft`, `expect.poll`, `vi.waitFor`, `toMatchFileSnapshot`.
- Đọc và cập nhật file `.snap` đúng định dạng của Jest hoặc Vitest.
- Hỗ trợ comment `// @vitest-environment jsdom` hoặc `happy-dom` (cần cài gói tương ứng).

Mình thử viết một file test dùng `import { describe, expect, test, vi } from "vitest"` với `vi.hoisted` và `vi.mock(..., async (importOriginal) => ...)` trong thư mục trống không có `node_modules`. `bun test` chạy qua trong 7 ms.

Trên bộ benchmark 320 file test (mỗi file load jsdom, react-dom và Testing Library) với 16 worker: `bun test --parallel=16` chạy hết **11.3 giây** (5.96 GB RAM), so với Vitest 3.2.7 `vmThreads` là 45.3 giây (18.9 GB RAM) và `forks` là 71.6 giây (3.38 GB RAM). Chế độ mới `--isolate=modules` tách riêng module, mock và DOM window cho từng file nhưng dùng chung global object để giữ JIT code; lỗi rò rỉ bộ nhớ khi mock ở nhiều file cũng đã sửa (80 file test giảm từ 1,591 MB xuống 215 MB).

Chưa phải mọi thứ của Vitest đều chạy được: `bun test` không đọc `vitest.config.ts` (phải chuyển cấu hình sang `[test]` trong `bunfig.toml`), và chưa hỗ trợ browser mode, `bench`, in-source test hay chuỗi Chai kiểu `expect(x).to.equal(y)`.

## Thay 16 thư viện C/C++ bằng Rust và tối ưu cho production

Sau khi viết lại phần lõi sang Rust ở bản 1.4, Bun 1.5 tiếp tục thay 16 thư viện C/C++ xử lý dữ liệu đầu vào không tin cậy: từ nén dữ liệu (zlib-ng, libdeflate, brotli, zstd), giải mã ảnh (libspng, libjpeg-turbo, libwebp), đọc archive (libarchive), HTTP parser (picohttpparser, llhttp, ls-hpack), DNS (c-ares), ICU, HdrHistogram cho tới memory allocator (thay mimalloc) và bỏ hẳn libuv trên Windows.

Phần parser và codec biên dịch với `#![forbid(unsafe_code)]`, chỉ gọi SIMD kernel (viết bằng C++ Highway hoặc Rust/assembly) cho vòng lặp nóng nhất. Để tránh hồi quy bảo mật, đội Bun chạy fuzzing đối chiếu với thư viện C gốc (riêng PNG là 38 tỷ lượt decode), tái hiện toàn bộ 86 CVE cũ của libpng cùng các CVE của libarchive, và viết cả công cụ dùng theorem prover để kiểm tra lỗi đọc ngoài biên ở vòng lặp nén.

Vài con số đáng chú ý từ đợt thay máu này:

| Tác vụ | Bun 1.5 | Bun 1.4.0 | Nhanh hơn |
|---|---|---|---|
| Nén gzip 1 MB (`node:zlib`) | **333 MB/s** | 58.9 MB/s | 5.7x |
| Nén Brotli quality 11 (1 MB) | **14.7 MB/s** | 0.49 MB/s | 30x |
| Nén zstd 1 MB | **475 MB/s** | 207 MB/s | 2.3x |
| `structuredClone()` object lồng nhau | **182 ns** | 3.29 µs | 18x |
| Stream file lớn trên Windows (IOCP) | **4.34 GB/s** | 0.96 GB/s | 4.5x |

Ở khía cạnh chạy server lâu dài, hai thay đổi sau tác động thẳng vào hóa đơn cloud:

- **Giảm 71–91% CPU khi server rảnh.** Trước đây chỉ cần vài health check thỉnh thoảng ghé qua là timer GC chạy mỗi giây một lần. Bản 1.5 để timer tự giãn ra: đo trong 2 phút rảnh (có health check mỗi 10 giây), Hono và Elysia giảm 91% CPU, Fastify giảm 79%, Express giảm 75%, Next.js SSR giảm 71%.
- **Giảm RAM khi rảnh.** Sau một lúc không có tải, JavaScriptCore xả bớt mã máy JIT đã sinh ra. Sau 60 giây tải và 3 phút rảnh, Next.js SSR giảm từ 192 MB xuống 111 MB (Node 26 là 170 MB).

Ngoài ra, JavaScriptCore và runtime cũng tăng tốc nhiều tác vụ quen thuộc: lặp `for (const [k, v] of map)` nhanh hơn 6.9 lần, `JSON.stringify()` mảng object đồng nhất nhanh hơn 2.3 lần, `n.toLocaleString("en-US")` nhanh hơn 57 lần nhờ tái sử dụng formatter, và `node:http` trả response lớn nhanh hơn tới 3.4 lần.

## `bun build`, `bun install` và các API mới đáng chú ý

### Đóng gói thư viện bằng `bun build --dts` và `--library`

Muốn xuất bản thư viện TypeScript, bạn không cần chạy thêm `tsc` để tạo file `.d.ts` nữa. `bun build --dts` tự type-check rồi sinh file `.d.ts` chỉ cho những file thực sự đi từ entry point (đồng thời tự thêm đuôi `.js` cho import để tương thích `nodenext`).

Mình chạy thử `bun build --library` trên một package mẫu nhỏ, kết quả trong `dist/` có đủ 4 file: `index.js`, `index.d.ts`, `index.aot.ts` (bản giữ lại type cho ai dùng `bun compile`) và một file `package.json` đã điền sẵn `exports` (kèm condition `"aot"`), `types` và `files`. Chỉ cần `cd dist && bun publish`.

Bundler cũng tree-shake tốt hơn qua `export * as`, `import()` động và CommonJS default import: bundle dùng vài hàm của Effect 4.2 và Zod 4.6 nhỏ hơn **79%**. Thời gian build giảm 14–31%, và chế độ `--splitting` tự gộp chunk hay tải cùng nhau kèm thẻ `<link rel="modulepreload">` cho trình duyệt.

### Các API runtime mới

- **HTTP/2 trong `Bun.serve()`:** bật bằng `http2: true` trên cùng port TLS và dùng chung `routes`/`fetch`. Đạt 316k req/s ở bài đo Hello World (so với 27.7k trên `node:http2` của Node 26). Chưa hỗ trợ WebSocket, server push và response trailer (cho gRPC) qua HTTP/2.
- **`Bun.diff`:** tạo, parse và áp patch unified diff, cấu trúc trả về giống gói `diff` trên npm nhưng nhanh hơn từ 3.6 lần đến 2,466 lần (ở trường hợp file viết lại toàn bộ).
- **`Promise.allKeyed()` và `Promise.allSettledKeyed()`:** truyền vào object thay vì mảng để lấy kết quả theo tên key, đúng như đề xuất Stage 3 (và [TS 7.1](/blog/typescript-7-1-rc/) cũng vừa thêm type vào `--lib esnext`).
- **Zip trong `Bun.Archive`:** tạo và giải nén file `.zip` đa luồng, nhanh hơn `7z` và `zip`/`unzip` nhiều lần trên 9,018 file.
- **`Bun.FetchSession`:** gom cấu hình TLS, proxy, keep-alive và connection pool riêng cho từng nhóm request.
- **`import.meta.glob` và `import source`:** hỗ trợ cú pháp glob và hậu tố `?inline`, `?worker` giống Vite, cộng thêm `import source mod from "./add.wasm"` cho WebAssembly.
- **Stream khi ghi response:** `await Bun.write("./big.tar.gz", await fetch(url))` giờ stream thẳng xuống đĩa; tải file 128 MiB chỉ tăng thêm 4 MB peak RAM thay vì 137 MB.
- **`Bun.SQL` và `Bun.redis`:** `Bun.SQL` có `query.cancel()`, `COPY` qua web stream, `SQL.camel`, và giữ kết nối qua `bun --hot`; `Bun.redis` thêm `{ buffer: true }` để đọc dữ liệu nhị phân và tự subscribe lại kênh khi reconnect.

### `bun install` cho CI và monorepo

Bản 1.5 tổng hợp loạt cải tiến package manager từ 1.4.4: hỗ trợ chuyển lockfile từ Yarn Berry (`yarn.lock` sang `bun.lock`), tách bước tải và cài cho Docker layer cache bằng `bun pm fetch` kết hợp `bun install --offline --frozen-lockfile`, xuất bản monorepo theo thứ tự phụ thuộc bằng `bun publish --recursive`, hỗ trợ `packageExtensions` giống pnpm/Yarn, và trên Linux chỉ tải đúng bản `glibc` hoặc `musl` thay vì tải cả hai.

## Cần kiểm tra gì trước khi `bun upgrade`?

Bun 1.5 có khá nhiều breaking change, phần lớn nhằm đổi mặc định cho an toàn hơn ở production và bám sát hành vi của Node.js/Vitest. Nếu dự án đang dùng Bun, mình sẽ rà 6 điểm này đầu tiên:

1. **`Bun.serve()` mặc định chạy production.** Chế độ development chỉ bật khi bạn truyền `--hot` hoặc `--watch`. Đặt `NODE_ENV=development` không còn bật dev mode nữa. Nếu script dev đang viết là `bun server.ts`, đổi thành `bun --hot server.ts`. Ngoài ra, `development: false` không còn tự bật `reusePort`; nếu chạy nhiều process chung port, khai báo rõ `reusePort: true`.
2. **`bun build` mặc định build production**, bất kể `NODE_ENV` là gì (kể cả khi có `--watch`). Build cho dev hay test cần thêm `--development`. Cờ `--env` giờ lấy giá trị từ `.env.production` ngay cả khi `NODE_ENV=test`, nên kiểm tra lại script staging/test.
3. **Thay đổi trong `bun test`:**
   - `.resolves`, `.rejects` và `toThrow()` trên hàm async giờ trả về Promise thay vì chặn đồng bộ. Quên `await` sẽ làm dòng code phía sau chạy trước.
   - `vi.mock()` và `jest.mock()` ở top-level bị hoist lên trên `import`. Nếu factory đọc biến khai báo bên ngoài, bọc biến đó trong `vi.hoisted()`. Mock cũng không còn rò rỉ sang file test tiếp theo.
   - File import từ `"vitest"` đổi sang hành vi của Vitest: tham số đầu của `test(...)` là context chứ không phải callback `done`, và hàm trả về từ `beforeEach` sẽ chạy như teardown (cẩn thận mấy dòng arrow function viết tắt kiểu `beforeEach(() => spy.mockClear())`).
4. **Top-level `await` bị treo sẽ thoát với mã lỗi 13** (giống Node.js). Nếu trước giờ bạn dùng `await new Promise(() => {})` để giữ process sống, đổi sang `setInterval(() => {}, 60_000)`.
5. **`bun check` nâng thẳng lên TypeScript 7.1**, không có cờ hạ về 7.0. Code cũ có thể gặp các lỗi chặt hơn của 7.1 (như `TS2344` trong distributive conditional type), `target` mặc định lên `es2026`, và nếu `tsconfig.json` bật `incremental`/`composite`, nên thêm `*.tsbuildinfo` vào `.gitignore`.
6. **CSS, bundler và môi trường:** CSS mặc định nhắm trình duyệt mới hơn (Chrome 111, Firefox 114, Safari 16.4; cần hỗ trợ cũ hơn thì truyền `--css-target`). Object namespace từ `import * as` trong bundle giờ là read-only. Tùy chọn JSX truyền cho Bun ghi đè `tsconfig.json` thay vì ngược lại. Dữ liệu nén gzip/Brotli/zstd ra byte khác bản cũ nên hash file nén (gồm cả shasum của `bun pm pack`) sẽ đổi. Trên Windows, một số native addon gọi sâu vào libuv như `zeromq` 6 hay `deasync` không còn chạy được.

:::advanced
Nếu dự án nhảy thẳng từ Bun 1.4.0 lên 1.5.0 (bỏ qua 1.4.1–1.4.5), nhớ kiểm tra thêm vài thay đổi ở giữa chừng:

- **Mutual TLS:** chỉ truyền `ca` vào `Bun.serve()` hay `node:tls` không còn bắt client gửi chứng chỉ; phải đặt `requestCert: true`.
- **`fetch()`:** mã lỗi đổi sang chuẩn errno (ví dụ `ECONNREFUSED` thay cho `ConnectionRefused`), và TLS xác thực theo URL chứ không theo header `Host` tự đặt.
- **`ws`:** không bắt sự kiện `'error'` giờ trở thành uncaught exception giống Node.js.
- **`Bun.SQL`:** không còn đọc biến môi trường chung `PASSWORD`, phải dùng `PGPASSWORD` hoặc `MYSQL_PASSWORD`.
:::

## Nên thử cái nào trước?

Nếu đang viết CLI, worker ngắn hạn hoặc serverless bằng TypeScript, `bun compile --trim` đáng thử ngay. Giảm cold start xuống vài chục mili-giây và cắt 40% RAM mà không phải viết lại sang Go hay Rust là lợi ích nhìn thấy ngay trên hóa đơn và trải nghiệm người dùng.

Với các dự án Node.js hoặc frontend bình thường chưa có ý định đổi runtime, bạn vẫn có thể tận dụng ngay `bun lint`, `bun fmt` và `bun check` trên CI hoặc pre-commit hook để rút thời gian chờ xuống dưới 1 giây. Riêng việc nâng cấp các backend đang chạy Bun 1.4 lên 1.5, hãy chạy lại toàn bộ test suite trước (đặc biệt để bắt lỗi thiếu `await` và hoist mock) rồi kiểm tra kỹ biến môi trường và mode production của `Bun.serve()` cùng `bun build`.
