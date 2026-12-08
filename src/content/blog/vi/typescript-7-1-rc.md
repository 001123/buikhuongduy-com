---
title: "TypeScript 7.1 RC có gì mới, và nhìn lại những điểm đột phá của TypeScript 7"
seoTitle: "TypeScript 7.1 RC có gì mới (kèm tóm tắt TypeScript 7)"
description: "Tóm tắt TypeScript 7.1 RC: nhanh hơn TS 7.0 tới 2.2 lần, API mới cho tool, content mapper cho Astro/Vue/Svelte/MDX, import attributes trong ambient module, source phase imports, target es2026 và một thay đổi về distributive conditional type. Kèm phần nhìn lại TypeScript 7: compiler viết lại bằng Go, nhanh 8–12 lần, default mới và các option bị bỏ."
pubDate: 2026-12-08T22:30:00+07:00
category: typescript
tags: [typescript, release]
---

:::tldr
- **TypeScript 7.1 RC** ra ngày 4/12/2026. Team nói bản stable sẽ có "trong hai tuần tới", từ giờ chỉ sửa lỗi nghiêm trọng. Cài thử: `npm install -D typescript@rc`.
- Nhắc lại **TypeScript 7.0** (7/2026): compiler được port sang **Go**, build nhanh khoảng **8–12 lần** so với TS 6, type-check chạy song song (`--checkers`, `--builders`), `strict` bật mặc định, nhiều option cũ thành lỗi cứng.
- 7.1 nhanh hơn 7.0 thêm **1.2–2.2 lần** và tốn ít RAM hơn **27–49%** trên các codebase team đo.
- 7.1 có lại **API** cho tool (`typescript/sync`, `typescript/async`...). Đây là thứ 7.0 còn thiếu.
- **Content mapper**: cơ chế plugin mới để Astro, Vue, Svelte, MDX... chạy được trên TS 7. Hiện mới là bản prototype.
- Thêm: import attributes trong ambient module (`with { type: "css" }`), `import source`, `--target es2026`, vài method mới trong `--lib esnext`, bản WebAssembly thử nghiệm.
- Một thay đổi có thể làm code cũ báo lỗi: kiểm tra chặt hơn khi dùng **distributive type parameter** trong conditional type.
:::

Ngày 4/12/2026, team TypeScript công bố [TypeScript 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/). Bài gốc dài, nhiều link PR. Mình đọc hết, lọc lại những phần dev frontend và fullstack nên biết, và chạy thử vài ví dụ bằng `typescript@7.1.1-rc`.

Vì 7.1 xây tiếp trên 7.0, phần đầu bài nhắc lại những điểm đột phá của [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). Nếu bạn còn đang ở TS 5.x hoặc 6.x thì đọc phần đó trước.

## Nhìn lại TypeScript 7.0: compiler viết lại bằng Go

TypeScript 7.0 ra ngày 8/7/2026. Thay đổi lớn nhất nằm ở bên trong: compiler và language service được **port sang Go** thành native code, thay cho bản JavaScript cũ. Bạn vẫn cài bằng `npm install -D typescript` và gọi `npx tsc` như cũ.

### Nhanh hơn khoảng 10 lần

Team nói build đầy đủ thường nhanh hơn **8–12 lần**. Số đo trong bài 7.0:

| Codebase | TS 6 | TS 7 | Nhanh hơn |
|---|---|---|---|
| vscode | 125.7s | 10.6s | 11.9x |
| sentry | 139.8s | 15.7s | 8.9x |
| bluesky | 24.3s | 2.8s | 8.7x |
| playwright | 12.8s | 1.47s | 8.7x |
| tldraw | 11.2s | 1.46s | 7.7x |

RAM cũng giảm, từ 6% (sentry) tới 26% (bluesky). Trong editor, mở một file có lỗi trong codebase VS Code giảm từ khoảng 17.5 giây xuống dưới 1.3 giây.

Mấy con số từ công ty dùng thật: Slack giảm thời gian type-check trên CI từ khoảng 7.5 phút xuống 1.25 phút. Canva thấy lỗi đầu tiên trong editor sau khoảng 4.8 giây, trước đó là 58 giây.

### Type-check song song

TS 7 chạy nhiều type-checker cùng lúc, mặc định **4**. Có ba cờ để chỉnh:

```bash
# Tăng số type-checker chạy song song (tốn thêm RAM)
tsc --checkers 8

# Với project references: build bao nhiêu project cùng lúc
tsc --build --builders 4 --checkers 4   # tối đa 4 x 4 = 16 checker

# Chạy một luồng, để debug hoặc khi máy yếu
tsc --singleThreaded
```

Với `--checkers 8`, vscode build còn 7.51s, nhanh hơn TS 6 khoảng **16.7 lần**. Kết quả type-check tất định (deterministic) khi giữ nguyên số checker. Bài gốc có lưu ý: đổi số checker thì trong vài trường hợp hiếm có thể thấy kết quả phụ thuộc thứ tự.

`--watch` cũng được viết lại, dựa trên bản port sang Go của file watcher trong Parcel. Bản polling cũ bằng Go tốn tài nguyên quá.

### Default mới và option bị bỏ

TS 7.0 cố giữ hành vi type-check giống TS 6.0. Những gì TS 6.0 đánh dấu deprecated thì sang 7.0 thành **lỗi cứng**. Mấy default đổi mà bạn sẽ đụng ngay:

- `strict` mặc định là `true`.
- `module` mặc định `esnext`. `target` mặc định là bản ECMAScript stable mới nhất (bản ngay trước `esnext`).
- `types` mặc định là `[]`. Project cần global của Node hay Jest thì phải khai báo: `"types": ["node", "jest"]`. Muốn quay về kiểu cũ thì đặt `["*"]`.
- `rootDir` mặc định `./`. Nếu `tsconfig.json` nằm ngoài `src` thì nên đặt `"rootDir": "./src"`.
- `noUncheckedSideEffectImports` bật mặc định.

Các option sau giờ báo lỗi: `target: es5`, `downlevelIteration`, `moduleResolution: node` (`node10`) và `classic`, `module` là `amd`/`umd`/`systemjs`/`none`, `baseUrl`, đặt `esModuleInterop` hoặc `alwaysStrict` về `false`, cú pháp `import ... assert {}` (thay bằng `with {}`), và từ khóa `module` khi khai báo namespace.

Nhìn danh sách này thì thấy hướng đi khá rõ: TypeScript bỏ dần những thứ phục vụ thời ES5 và CommonJS.

Một thay đổi nhỏ mà vui: template literal type giờ giữ nguyên Unicode code point. Emoji `"😀"` không còn bị cắt làm hai nửa surrogate khi tách chuỗi ở mức type.

### Chạy song song với TS 6

TS 7.0 **không có API** cho tool. Những tool import thẳng `typescript` (typescript-eslint chẳng hạn) vẫn cần TS 6. Team làm package `@typescript/typescript6`, cung cấp lệnh `tsc6` và API của TS 6.0. Cách bài gốc gợi ý để giữ cả hai:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

Cũng vì thiếu API mà Vue, Svelte, MDX, **Astro** chưa dùng được TS 7 trong editor. Các tool này dựa trên Volar, mà Volar cần API của TS 6. Chính trang này vẫn đang ở `typescript@6.0.3` vì lý do đó. Đây là chỗ 7.1 bắt đầu gỡ.

## TypeScript 7.1 RC: nhanh hơn nữa

Bản 7.1 có cả chục PR tối ưu: checker, parser, xử lý union, lập lịch cho `tsc -b`, language server, bộ nhớ, thêm cả PGO profile mặc định cho compiler. Team đo với 4 checker mặc định và `--noEmit`:

| Codebase | TS 7.0 | TS 7.1 RC | Nhanh hơn | RAM giảm |
|---|---|---|---|---|
| bluesky | 3.97s | 3.3s | 1.2x | 28.0% |
| mui-docs | 19.1s | 8.77s | 2.2x | 49.2% |
| sentry | 17.5s | 12.8s | 1.4x | 27.7% |
| t3code-server | 23s | 16.9s | 1.4x | 29.0% |
| vscode | 19.4s | 14.9s | 1.3x | 26.6% |

Phần RAM giảm làm mình chú ý hơn tốc độ. mui-docs từ 7,043 MiB xuống 3,580 MiB, gần một nửa. Trên CI runner ít RAM, chừng đó đủ để quyết định build chạy xong hay bị OOM.

## API mới cho tool

Đây là thay đổi quan trọng nhất của 7.1 với hệ sinh thái. API được chia thành nhiều entry point:

- `typescript/sync`: client đồng bộ.
- `typescript/async`: client trả về `Promise`.
- `typescript/fs`: dựng file system ảo.
- `typescript/ast`, `typescript/ast/is`, `typescript/ast/factory`: làm việc với AST.
- `typescript/wasm`: thử nghiệm, dùng với bản WebAssembly.

Ví dụ nhỏ: dùng API để type-check một file. Mình đã chạy thử đoạn này với `7.1.1-rc`:

```ts
import { API, formatDiagnostics } from "typescript/sync";

// API và Program đều là Disposable: dùng `using` để tự giải phóng
using api = new API();
using program = api.createProgram(["./src/a.ts"], { strict: true, noEmit: true });

const diagnostics = program.getSemanticDiagnostics();
console.log(formatDiagnostics(diagnostics, api));
// src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'.
```

`API` và `Program` cài `Symbol.dispose`, nên dùng được với `using` (hoặc gọi `dispose()` bằng tay). Lý do: phía sau là một tiến trình native, quên giải phóng là rò bộ nhớ. Lưu ý đoạn trên **không đọc `tsconfig.json`**, khác với `tsc`.

API còn có **snapshot**: `api.createSnapshot(...)` tạo trạng thái của project tại một thời điểm, rồi `snapshot.update(...)` tạo snapshot mới khi file đổi. Kết hợp với `createFileSystem`, `createFileSystemLayer` trong `typescript/fs`, tool có thể type-check code nằm hoàn toàn trong bộ nhớ, ví dụ playground hay code AI vừa sinh ra mà chưa ghi xuống đĩa.

## Content mapper: Astro, Vue, Svelte, MDX trên TS 7

Content mapper là điểm plugin mới. Bạn đăng ký một mapper cho một đuôi file (`.astro`, `.vue`...). Mapper biến file đó thành một file TypeScript ảo, kèm mapping về vị trí gốc để lỗi và hover hiện đúng chỗ. Ý tưởng lấy từ Volar.

Cấu hình nằm trong `tsconfig.json`, dưới key `contentMappers`, mỗi mục có `package`, `extensions` và `options`. Vì mapper là code bên ngoài, `tsc` chỉ chạy nó khi có cờ `--runExternalCode`. Trong VS Code thì cần workspace trust và cấp quyền cho content mapper. Tắt bằng setting `js/ts.contentMappers.enabled`.

Bài gốc liệt kê prototype cho Astro, CSS Modules, Ember, MDX, Svelte và Vue. Phần lớn là PR hoặc repo thử nghiệm, chưa phải bản chính thức. Nên với project Astro như trang này, mình sẽ chờ `@astrojs/check` và extension Astro hỗ trợ chính thức rồi mới chuyển.

Đi kèm là cờ mới `--disableDynamicImportExtensionRewriting`. Khi bật `--rewriteRelativeImportExtensions`, TS chèn helper lúc chạy để sửa đuôi file trong `import()` với đường dẫn động. Helper này xung đột khi content mapper đặt `outputExtensions` cùng một glob `include`, và 7.1 sẽ báo lỗi trong trường hợp đó. Cờ mới tắt helper đi. Lúc đó bạn tự đảm bảo đường dẫn chạy đúng.

## Import attributes trong ambient module

Trình duyệt đã hỗ trợ `import sheet from "./a.css" with { type: "css" }`, và có hai proposal là `type: "text"` và `type: "bytes"`. Trước đây ta khai báo kiểu `declare module "*.css"`, theo đuôi file, nên cùng một file `.css` không thể có type khác nhau tùy attribute.

TS 7.1 cho khai báo ambient module theo attribute:

```ts
// globals.d.ts
declare module "*" with { type: "css" } {
  const sheet: CSSStyleSheet;
  export default sheet;
}

declare module "*" with { type: "text" } {
  const text: string;
  export default text;
}

declare module "*" with { type: "bytes" } {
  const bytes: Uint8Array;
  export default bytes;
}
```

```ts
import sheet from "./theme.css" with { type: "css" };
import readme from "./README.md" with { type: "text" };

document.adoptedStyleSheets = [sheet]; // sheet là CSSStyleSheet

const n: number = readme;
// Lỗi: TS2322 Type 'string' is not assignable to type 'number'.
```

Mình chạy đoạn trên với `--module esnext`. Hai lưu ý từ bài gốc: TS không kiểm tra file có tồn tại trên đĩa với các import khớp khai báo này, và những khai báo này không có sẵn trong lib. Thư viện cũng không nên đưa chúng vào package publish, để app tự khai báo.

## Source phase imports

Cú pháp mới `import source`, lấy "nguồn" của module thay vì chạy nó. Hiện tại có ích nhất với WebAssembly: bạn nhận về một `WebAssembly.Module` chưa instantiate.

```ts
import source addModule from "./add.wasm";

// Tự instantiate, tự truyền import object nếu cần
const instance = await WebAssembly.instantiate(addModule);
```

Chỉ dùng được với default import. Bản động là `import.source("./add.wasm")`. Type trả về là `AbstractModuleSource`, một global type mới trong `lib.esnext.d.ts`. Cần `--module` là `esnext`, `nodenext` hoặc `preserve`, cộng với `esnext` trong `--lib` hoặc `--target`. Mình thử với `--target es2025` thì nhận ngay `Cannot find global type 'AbstractModuleSource'`. Node.js bản mới đã hỗ trợ source import cho Wasm.

## `--target es2026` và method mới

`es2026` giờ là giá trị stable cho `--target` và `--lib`. Những API được đưa vào `--lib es2026`:

```ts
// Cộng số thực chính xác, không bị lệch kiểu 0.1 + 0.2
Math.sumPrecise([0.1, 0.2, 0.3]);

// Lấy giá trị trong Map, chưa có thì thêm vào
const cache = new Map<string, number[]>();
cache.getOrInsert("a", []).push(1);
cache.getOrInsertComputed("b", (key) => [key.length]);

// Nối nhiều iterator
Iterator.concat([1, 2], [3]).toArray(); // [1, 2, 3]

// Kiểm tra Error kể cả khi đến từ realm khác (iframe, vm)
Error.isError(new Error("x"));

// Uint8Array <-> base64 / hex
new Uint8Array([72, 105]).toBase64(); // "SGk="
```

Danh sách còn có `JSON.rawJSON()` và `Array.fromAsync()`.

`--lib esnext` thì có thêm các method đang ở dạng proposal:

```ts
// Chờ nhiều Promise, kết quả giữ nguyên key
const { user, posts } = await Promise.allKeyed({
  user: fetchUser(),
  posts: fetchPosts(),
});

// Chia iterator thành từng nhóm 2 phần tử
const pages = [...[1, 2, 3, 4, 5].values().chunks(2)]; // [[1, 2], [3, 4], [5]]

// Ghép nhiều iterator theo cặp
const pairs = [...Iterator.zip([[1, 2], ["a", "b"]])]; // [[1, "a"], [2, "b"]]
```

Ngoài ra có `Promise.allSettledKeyed`, `Iterator.zipKeyed`, `Iterator.prototype.join` và `Iterator.prototype.includes`. `Promise.allKeyed` là cái mình muốn dùng nhất: hết cảnh `Promise.all([a, b])` rồi destructure theo vị trí, đổi thứ tự là sai.

## TypeScript chạy trong WebAssembly

7.1 có bản thử nghiệm build sang `wasip1`. Package `@typescript/typescript-wasip1-wasm` chứa `lib/tsc.wasm`, chạy được trong trình duyệt, trong VS Code for the Web, hoặc chạy như lệnh WASI (`tsc` hoặc LSP) bằng wasmtime, wasmer, wazero. [Playground v2](https://www.typescriptlang.org/play/v2/) cũng dùng bản này.

## Thay đổi có thể làm code cũ báo lỗi

Có hai mục trong phần "Notable Behavioral Changes". Mục thứ nhất là `lib.d.ts`: DOM type được sinh lại nên có thể đổi kết quả type-check ở vài chỗ.

Mục thứ hai đáng để ý hơn. Trong conditional type phân phối (distributive conditional type), ở mỗi nhánh TS giờ coi type parameter là một type mới, cụ thể hơn, không còn hoán đổi được với type gốc. Ví dụ trong bài gốc:

```ts
type Show<A extends number, B extends A> = [A, B];

// A được phân phối (distributed) qua từng thành phần của union
type Issue<A extends number, B extends A> = A extends B ? never : Show<A, B>;
```

Mình chạy cả hai phiên bản. `tsc6` (TS 6.0.3) không báo gì. TS 7.1 RC báo:

```text
error TS2344: Type 'B' does not satisfy the constraint 'A'.
  'B' is only assignable to the non-distributed 'A', but 'A' has been distributed here.
```

Lý do: `B extends A` nói về `A` ban đầu, có thể là cả union `1 | 2`. Trong nhánh false, `A` đã bị tách thành từng phần tử, ví dụ chỉ còn `1`. `B` có thể là `2`, không thỏa `1`. Trước đây TS cho qua, giờ thì không.

Cách sửa theo bài gốc: bỏ constraint không cần thiết, hoặc thêm điều kiện kiểm tra trong conditional type.

:::advanced
### Thử 7.1 RC mà không phá project

Cách ít rủi ro nhất là cài song song như bài 7.0 gợi ý: giữ `typescript` là bản 6 cho ESLint và tool cũ, cài `@typescript/native` là `typescript@rc`, rồi chạy `npx tsc --noEmit` trên CI xem có lỗi mới không. Lỗi distributive ở trên là thứ mình sẽ tìm đầu tiên trong các file utility type.

### `--checkers` trên CI

Mỗi checker tốn thêm RAM. Runner nhỏ mà tăng `--checkers` có thể chậm hơn vì swap hoặc OOM. Đo trước với vài giá trị, hoặc dùng `--singleThreaded` để so sánh.
:::

## Nên lên 7.1 chưa?

Nếu project đã chạy TS 7.0 thì 7.1 stable là bản nên lên: nhanh hơn, ít RAM hơn, và chỉ có một thay đổi đáng chú ý về distributive type. Chạy thử RC ngay để thấy lỗi sớm.

Nếu project còn ở TS 6 vì Astro, Vue, Svelte hay MDX như trang này thì 7.1 là bản mở đường, chưa phải bản để chuyển ngay. API và content mapper đã có. Phần còn lại là chờ các framework ra bản hỗ trợ chính thức.

Team nói TS 7.1 đã đủ tính năng, và họ chuyển sang làm 7.2. Theo bài 7.0, từ giờ cứ 3–4 tháng sẽ có một bản có tính năng mới.

Đọc thêm: [TypeScript Generics](/blog/typescript-generics/) nếu đoạn distributive conditional type ở trên còn khó hiểu, và [10 hiểu lầm TypeScript hay gặp](/blog/typescript-common-misconceptions/).
