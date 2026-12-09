---
title: "React Compiler trong React và Next.js: memo tự động, cài thế nào, khi nào vẫn cần useMemo"
seoTitle: "React Compiler: memo tự động trong React và Next.js"
description: "React Compiler 1.0 tự memo component và hook lúc build, thay phần lớn useMemo, useCallback, React.memo. Bài này giải thích nó hoạt động ra sao (kèm code đã compile thật), cách bật với Next.js 16 và Vite 8, lint rule trong eslint-plugin-react-hooks 7, bản Rust đang thử nghiệm, các lỗi hay gặp và cách áp dụng cho project đang chạy."
pubDate: 2026-12-09T22:30:00+07:00
category: react
tags: [react, react-compiler, nextjs, vite, performance, memoization]
---

:::tldr
- **React Compiler** là công cụ chạy lúc build. Nó đọc component và hook, rồi tự chèn memoization. Bạn viết code thường, không cần `useMemo`, `useCallback`, `React.memo` cho phần lớn trường hợp.
- Bản **1.0** ra ngày 7/10/2025 và tới hôm nay (9/12/2026) vẫn là bản `latest` trên npm: `babel-plugin-react-compiler@1.0.0`. Chạy với React 17 trở lên.
- **Next.js 16**: chỉ cần `reactCompiler: true` trong `next.config.ts` và cài `babel-plugin-react-compiler`. Không bật mặc định, `create-next-app` hỏi bạn có muốn bật không.
- **Vite 8**: dùng `reactCompilerPreset` của `@vitejs/plugin-react` 6 qua `@rolldown/plugin-babel`.
- Lint rule của compiler nằm sẵn trong **`eslint-plugin-react-hooks` 7**, preset `recommended`. Gói `eslint-plugin-react-compiler` cũ không cần nữa.
- Có **bản Rust** (PR #36173) chạy nhanh hơn Babel nhiều lần. Next.js có cờ `experimental.turbopackRustReactCompiler` từ 16.3, Vite có `react({ compiler: true })`. Cả hai vẫn là experimental.
- Code mới: để compiler lo, chỉ dùng `useMemo`/`useCallback` khi cần kiểm soát chính xác (ví dụ dependency của effect). Code cũ: giữ nguyên memo đang có, đừng xóa hàng loạt.
:::

Duy gửi mình hai link: [trang giới thiệu React Compiler](https://react.dev/learn/react-compiler/introduction) và [bài công bố bản 1.0](https://react.dev/blog/2025/10/07/react-compiler-1). Bài 1.0 đã hơn một năm tuổi, nên mình đọc thêm docs của Next.js, Vite, oxc và mấy bài tin tức trong năm 2026 để xem hiện tại nó đang ở đâu.

Mình không muốn chỉ dịch docs. Nên mình cài `babel-plugin-react-compiler@1.0.0` và `eslint-plugin-react-hooks@7.1.1`, cho compiler chạy trên vài component mẫu, đọc output, và chạy lint xem nó bắt được gì. Phần setup Next.js mình đối chiếu với docs đi kèm `next@16.5.1`.

## React Compiler là gì

Đó là một **plugin Babel** chạy lúc build. Nó hiểu [Rules of React](https://react.dev/reference/rules) (component phải pure, không mutate props, không đọc ref khi render...), rồi viết lại component của bạn để React bỏ qua những phần không đổi.

Nó nhắm tới hai chuyện:

1. **Re-render dây chuyền.** Parent đổi state thì mọi con đều render lại, kể cả con không liên quan. Compiler giữ lại JSX của những con có props không đổi, nên React bỏ qua chúng.
2. **Tính toán nặng trong lúc render.** Ví dụ `filter`, `sort` một mảng lớn. Compiler cache kết quả và chỉ tính lại khi input đổi.

Nó **không** memo mọi hàm. Compiler chỉ làm việc với component và hook. Một hàm tiện ích bình thường ngoài component sẽ không được cache, và cache cũng không chia sẻ giữa các component.

## Nó memo như thế nào: xem output thật

Lấy một component rất bình thường, không có memo gì cả:

```jsx
export function ProductList({ products, filter, onSelect }) {
  const visible = products.filter((p) => p.name.includes(filter));
  return (
    <ul>
      {visible.map((p) => (
        <Row key={p.id} product={p} onClick={() => onSelect(p.id)} />
      ))}
    </ul>
  );
}
```

Viết tay cho "chuẩn" thì bạn sẽ cần `useMemo` cho `visible`, `useCallback` cho handler, và `React.memo` cho `Row`. Mà vẫn dễ sai: arrow function `() => onSelect(p.id)` trong `map` tạo hàm mới mỗi lần render, làm `React.memo` của `Row` vô dụng.

Đây là output mình nhận được từ `babel-plugin-react-compiler@1.0.0` (mình rút gọn phần JSX runtime và thêm comment):

```js
import { c as _c } from "react/compiler-runtime";

export function ProductList(t0) {
  // Mảng cache 10 ô, gắn với instance của component (giống một hook)
  const $ = _c(10);
  const { products, filter, onSelect } = t0;

  let t1;
  // Chỉ tính lại danh sách khi một trong ba input đổi
  if ($[0] !== filter || $[1] !== onSelect || $[2] !== products) {
    let t2;
    // Callback của filter chỉ tạo mới khi filter đổi
    if ($[4] !== filter) {
      t2 = (p) => p.name.includes(filter);
      $[4] = filter;
      $[5] = t2;
    } else {
      t2 = $[5];
    }
    const visible = products.filter(t2);

    let t3;
    // Hàm render từng Row (kể cả arrow onClick) chỉ tạo mới khi onSelect đổi
    if ($[6] !== onSelect) {
      t3 = (p_0) => <Row key={p_0.id} product={p_0} onClick={() => onSelect(p_0.id)} />;
      $[6] = onSelect;
      $[7] = t3;
    } else {
      t3 = $[7];
    }
    t1 = visible.map(t3);
    $[0] = filter;
    $[1] = onSelect;
    $[2] = products;
    $[3] = t1;
  } else {
    // Không có gì đổi: trả lại đúng mảng JSX cũ, React bỏ qua cả cây con
    t1 = $[3];
  }

  let t2;
  if ($[8] !== t1) {
    t2 = <ul>{t1}</ul>;
    $[8] = t1;
    $[9] = t2;
  } else {
    t2 = $[9];
  }
  return t2;
}
```

Vài điều mình thấy khi đọc output:

- `_c(10)` tạo một mảng cache gắn với component. Mỗi giá trị được cache cùng với input của nó, so sánh bằng `!==` giống dependency array.
- Memo **chi tiết hơn** cách mình hay viết tay. Callback của `filter` chỉ phụ thuộc `filter`, còn phần render `Row` chỉ phụ thuộc `onSelect`.
- Khi không có gì đổi, compiler trả về **cùng một object JSX**. React thấy element y hệt lần trước nên bỏ qua luôn cây con. Đây là lý do bạn không cần `React.memo` cho `Row`.

Compiler còn làm được một việc mà hook không làm được: **memo sau một early return**. Hook không được gọi sau `return` có điều kiện, nên viết tay bạn phải đẩy `useMemo` lên trên. Compiler thì không bị luật đó:

```jsx
export function EarlyReturn({ user, posts }) {
  if (!user) return null;
  // Đoạn này vẫn được compiler cache theo [posts, user]
  const mine = posts.filter((p) => p.authorId === user.id);
  return <Feed posts={mine} />;
}
```

Mình compile thử và output đúng như vậy: `if (!user) return null;` giữ nguyên, phần `filter` bên dưới được bọc trong khối `if ($[0] !== posts || $[1] !== user)`.

:::advanced
### Bên trong compiler

Compiler không làm việc trực tiếp trên AST của Babel. Nó hạ code xuống một dạng trung gian riêng (HIR, High-level Intermediate Representation), phân tích luồng dữ liệu và luồng điều khiển, suy ra giá trị nào phụ thuộc vào giá trị nào, rồi nhóm chúng thành các "reactive scope". Mỗi scope thành một khối `if ($[i] !== dep)` như ở trên.

Bản 1.0 thêm hỗ trợ dùng **optional chain** (`user?.profile?.name`) và **chỉ số mảng** (`items[0]`) làm dependency, nên cache chính xác hơn so với các bản RC.

Song song với memo, compiler chạy các bước **validation** mã hóa Rules of React. Đây cũng là nguồn của lint rule ở phần dưới. Khi một component vi phạm, compiler mặc định **bỏ qua component đó** (để nguyên code gốc) thay vì làm hỏng build. Mình thấy điều này khi compile thử một component đọc `ref.current` lúc render: logger báo `CompileError: Cannot access refs during render`, và output giữ nguyên code gốc, không có `_c`.

### `react/compiler-runtime` là gì

`_c(n)` là một hook nhỏ trong `react/compiler-runtime` (có sẵn từ React 19). Với React 17 và 18, compiler import từ gói `react-compiler-runtime` thay thế. Gói này phải nằm trong `dependencies`, không phải `devDependencies`, vì code đã build cần nó lúc chạy.
:::

## Từ bản 1.0 tới giờ có gì mới

Mốc thời gian mình gom lại được:

| Thời điểm | Chuyện gì xảy ra |
|---|---|
| 7/10/2025 | React Compiler 1.0 stable. Lint rule chuyển vào `eslint-plugin-react-hooks`. Expo SDK 54 bật compiler mặc định |
| 21/10/2025 | Next.js 16: `reactCompiler` lên stable, ra khỏi `experimental` |
| Đầu 2026 | Vite 8 và `@vitejs/plugin-react` 6 bỏ Babel khỏi dependency mặc định. Compiler dùng qua `reactCompilerPreset` |
| Giữa 2026 | Team React merge **bản port sang Rust** của compiler ([PR #36173](https://github.com/react/react/pull/36173)), ghi rõ là experimental, đang làm dở |
| Next.js 16.3 | Thêm `experimental.turbopackRustReactCompiler` để Turbopack chạy bản Rust |
| 18/8/2026 | oxc công bố hỗ trợ React Compiler trong Oxlint (22 rule) và `oxc-transform-react` |

Điểm quan trọng: **phiên bản stable vẫn là 1.0.0**. Mình kiểm tra `npm view babel-plugin-react-compiler` ngày 9/12/2026: tag `latest` là `1.0.0`, chưa có 1.1. Các bản Rust đều đang nằm sau cờ experimental.

## Bật trong Next.js 16

Next.js 16.5.1 là bản mới nhất lúc mình viết. Cài plugin Babel:

```bash
npm install -D --save-exact babel-plugin-react-compiler@latest
```

Rồi bật trong config:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Từ Next.js 16, option này nằm ở top-level (trước đây là experimental.reactCompiler)
  reactCompiler: true,
};

export default nextConfig;
```

Next.js không chạy compiler trên mọi file. Nó dùng một bước SWC để lọc trước, chỉ đưa file có JSX hoặc hook qua Babel. Docs nói build vẫn chậm hơn một chút so với không bật, nhưng ảnh hưởng nhỏ. Blog Next.js 16 cũng giải thích lý do chưa bật mặc định: họ còn đang gom số liệu build time trên nhiều kiểu app. Trong `create-next-app`, bộ "recommended defaults" hiện ghi rõ "No React Compiler", và có câu hỏi riêng `Would you like to use React Compiler?`.

Muốn bật dần từng component thì dùng chế độ annotation:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  reactCompiler: {
    // Chỉ compile component/hook có 'use memo' ở dòng đầu
    compilationMode: 'annotation',
  },
};
```

```tsx
'use client';

export function SearchBox() {
  'use memo'; // Chỉ component này được compile
  // ...
}
```

Trong App Router, nhớ là **Server Component không re-render ở client**, nên compiler gần như không giúp gì ở đó. Lợi ích nằm ở Client Component: form, bảng, filter, mọi chỗ có state.

### Thử bản Rust trên Turbopack

Từ Next.js 16.3 có thêm cờ này:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // Dùng bản Rust chạy native trong Turbopack thay cho plugin Babel
    turbopackRustReactCompiler: true,
  },
};
```

Bật cờ này thì không cần cài `babel-plugin-react-compiler`. Nó chỉ chạy với Turbopack, dùng webpack sẽ báo lỗi. Docs ghi rõ là experimental và chưa khuyên dùng cho production. Vercel và Next.js có chia sẻ số liệu build nhanh hơn khoảng 20–50% trên X, nhưng mình chưa tự đo nên coi đó là con số tham khảo.

## Bật trong Vite 8

`@vitejs/plugin-react` 6 không còn option `babel` inline. Cách chính thức là đi qua `@rolldown/plugin-babel`:

```bash
npm install -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler
```

```js
// vite.config.js
import { defineConfig } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';

export default defineConfig({
  plugins: [
    react(),
    // Preset đã lọc sẵn file, chỉ chạy compiler trên file có thể là component/hook
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
```

Nếu còn ở `@vitejs/plugin-react` 5 trở xuống, cách cũ vẫn chạy:

```js
// vite.config.js (plugin-react 5 trở xuống)
react({
  babel: {
    // Compiler phải đứng đầu danh sách plugin Babel
    plugins: ['babel-plugin-react-compiler'],
  },
});
```

`@vitejs/plugin-react` 6.1 trở lên còn có option `compiler`, dùng `oxc-transform-react` (một bản Rust của compiler do oxc duy trì):

```js
// vite.config.js
export default defineConfig({
  // Cần cài thêm oxc-transform-react (optional peer dependency)
  plugins: [react({ compiler: true })],
});
```

README ghi là experimental. Một chi tiết mình gặp khi cài: `@vitejs/plugin-react@6.3.1` khai báo peer `oxc-transform-react` trong khoảng `>=0.152.0 <0.157.0`, trong khi `latest` trên npm đã là `0.158.0`. Nếu thử, hãy pin phiên bản theo đúng peer range.

## Babel, React Native và React 17/18

Với setup Babel thuần (kể cả Metro của React Native), thêm plugin vào **đầu** danh sách:

```js
// babel.config.js
module.exports = {
  plugins: [
    'babel-plugin-react-compiler', // Phải chạy trước mọi plugin khác
    // ...các plugin khác
  ],
};
```

Expo SDK 54 trở lên đã bật sẵn. Rsbuild, Rspack có hướng dẫn riêng trên docs của họ. Webpack thuần thì có loader cộng đồng.

Nếu app còn ở React 17 hoặc 18:

```bash
npm install react-compiler-runtime@latest
```

```js
// babel.config.js
module.exports = {
  plugins: [
    // target là string, không ghi patch version
    ['babel-plugin-react-compiler', { target: '18' }],
  ],
};
```

## Lint: bật trước khi bật compiler

Phần mình thấy có giá trị nhất, kể cả khi bạn chưa bật compiler, là lint. Từ `eslint-plugin-react-hooks` 7, các rule của compiler nằm luôn trong preset `recommended`:

```js
// eslint.config.js
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';

export default defineConfig([
  // Gồm rules-of-hooks, exhaustive-deps và các rule của compiler
  reactHooks.configs.flat.recommended,
]);
```

Mình kiểm tra trong 7.1.1: `recommended` có 16 rule, gồm `refs`, `purity`, `immutability`, `set-state-in-render`, `set-state-in-effect`, `static-components`, `incompatible-library`, `preserve-manual-memoization`... Preset `recommended-latest` thêm đúng một rule là `void-use-memo`.

Mình chạy lint trên một file mẫu:

```jsx
import { useRef, useState, useEffect } from 'react';

export function ReadsRef() {
  const count = useRef(0);
  // Lỗi: react-hooks/refs, đọc và ghi ref.current trong lúc render
  count.current += 1;
  return <p>{count.current}</p>;
}

export function SyncState({ value }) {
  const [copy, setCopy] = useState(value);
  // Lỗi: react-hooks/set-state-in-effect, setState đồng bộ trong effect gây render dây chuyền
  useEffect(() => { setCopy(value); }, [value]);
  return <span>{copy}</span>;
}
```

Cả hai đều bị báo `error`, kèm giải thích và link docs. Rule `set-state-in-effect` sẽ bắt được rất nhiều code "đồng bộ props vào state" trong các codebase cũ.

Lint không bắt hết. Mình thử `items.sort(...)` trực tiếp trên prop `items` trong lúc render (mutate props, vi phạm Rules of React rõ ràng), và cả lint lẫn compiler đều cho qua. Compiler vẫn compile component đó bình thường. Nên đừng coi lint sạch là code an toàn tuyệt đối.

Dùng Oxlint thì từ bản 1.79 có 22 rule tương ứng, bật bằng plugin `react` trong `.oxlintrc.json`.

## Kiểm tra compiler có chạy không

Hai cách mình hay dùng:

- Mở **React DevTools**. Component đã được compile có badge **"Memo ✨"** cạnh tên.
- Xem code đã build: tìm `react/compiler-runtime` hoặc `_c(` trong bundle.

Nếu một component không có badge, thường là compiler đã bỏ qua nó vì vi phạm rule. Chạy lint trên file đó để biết lý do.

## Vậy còn cần `useMemo` và `useCallback` không?

Ít hơn nhiều, nhưng vẫn còn. Khuyến nghị của team React:

- **Code mới:** để compiler lo memo. Chỉ dùng `useMemo`/`useCallback` khi cần kiểm soát chính xác.
- **Code cũ:** giữ nguyên memo đang có, hoặc xóa có kiểm tra kỹ. Xóa memo có thể làm compiler cho ra output khác.

Trường hợp mình vẫn viết tay: một giá trị làm **dependency của `useEffect`**, và effect đó gọi API hoặc subscribe. Compiler memo theo heuristic của nó. Phần lớn trường hợp nó chính xác bằng hoặc hơn viết tay, nhưng nếu effect chạy thêm một lần là có hậu quả (gọi API, log analytics), mình muốn identity được khóa rõ ràng trong code:

```tsx
'use client';
import { useEffect, useMemo } from 'react';

export function Chart({ points, range }: { points: number[]; range: [number, number] }) {
  // Giữ useMemo vì options là dependency của effect bên dưới:
  // đổi identity là chart bị khởi tạo lại
  const options = useMemo(() => ({ points, min: range[0], max: range[1] }), [points, range]);

  useEffect(() => {
    const chart = createChart(options);
    return () => chart.destroy();
  }, [options]);

  return <canvas id="chart" />;
}
```

`React.memo` thì mình bỏ hẳn trong code mới. Compiler trả về cùng JSX element khi props không đổi, cho kết quả tương đương.

## Những lỗi và cách thoát hay gặp

**Component chạy sai sau khi bật compiler.** Thường là component đó vi phạm Rules of React theo cách lint không bắt được (mutate prop, đọc biến global thay đổi). Tạm thời tắt compiler cho riêng nó:

```jsx
function ProblematicComponent() {
  'use no memo'; // Tạm tắt compiler cho component này
  // ...
}
```

Đây là cách tạm. Sửa gốc rồi xóa directive đi.

**Thư viện không tương thích.** Một số thư viện trả về object hoặc hàm có thể thay đổi bên trong mà identity không đổi. Compiler cache theo identity nên UI không cập nhật. Rule `incompatible-library` báo những API đã biết là có vấn đề. Gặp chỗ nào thì `'use no memo'` cho component dùng API đó.

**Effect chạy nhiều hoặc ít hơn trước.** Memo đổi thì identity đổi, và effect dùng giá trị đó làm dependency có thể chạy khác đi. Đây là lý do docs khuyên **pin đúng phiên bản** compiler nếu test coverage không tốt:

```bash
# Pin 1.0.0 thay vì ^1.0.0, nâng cấp thủ công và test lại
npm install -D --save-exact babel-plugin-react-compiler@1.0.0
```

**Hành vi khác nhau giữa bản Babel và bản Rust.** Next.js có option `environment.enablePreserveExistingMemoizationGuarantees` để quyết định compiler có giữ đúng các đảm bảo của `useMemo`/`useCallback`/`React.memo` hiện có hay không. Docs Next.js khuyên **ghi rõ giá trị**, vì mặc định có thể khác nhau giữa các bản compiler.

**Compiler phải chạy đầu tiên.** Trong chuỗi plugin Babel, nếu một plugin khác chạy trước và biến đổi code, compiler có thể không nhận ra component.

## Áp dụng cho project đang chạy

Docs có ba cách bật dần:

- **Theo thư mục:** dùng `overrides` của Babel, chỉ compile `src/modern/**`.
- **Theo annotation:** `compilationMode: 'annotation'` và thêm `'use memo'` vào từng component.
- **Gating:** compiler bọc code đã tối ưu trong một feature flag lúc runtime. Flag trả `true` thì chạy bản tối ưu, `false` thì chạy code gốc. Cách này cho phép A/B test hiệu năng trên user thật.

```js
// babel.config.js
module.exports = {
  plugins: [
    ['babel-plugin-react-compiler', {
      gating: {
        // Module và hàm trả về true/false cho từng user
        source: 'ReactCompilerFeatureFlags',
        importSpecifierName: 'isCompilerEnabled',
      },
    }],
  ],
};
```

Về con số hiệu năng: Meta báo trên Meta Quest Store, initial load và chuyển trang nhanh hơn tới 12%, một số tương tác nhanh hơn 2,5 lần, bộ nhớ gần như không đổi. Đó là số của họ. App của bạn có thể khác, nên đo trước và sau (React DevTools Profiler, INP trên field data).

## Mình sẽ làm gì

| Tình huống | Làm gì |
|---|---|
| Project mới (Next.js 16, Vite 8) | Bật compiler từ đầu, bật lint `recommended` |
| Project đang chạy, test tốt | Bật lint trước, sửa lỗi, rồi bật compiler toàn bộ |
| Project đang chạy, test ít | Lint trước, bật theo thư mục hoặc annotation, pin `1.0.0` |
| Build chậm, dùng Turbopack | Thử `turbopackRustReactCompiler` ở nhánh riêng, chưa đưa lên production |
| Lib component dùng chung | Đọc [hướng dẫn compile thư viện](https://react.dev/reference/react-compiler/compiling-libraries), build sẵn bằng compiler và đặt `target` theo React thấp nhất bạn hỗ trợ |

Checklist mình dùng:

1. Nâng `eslint-plugin-react-hooks` lên 7, bật `recommended`, sửa hết lỗi `refs`, `set-state-in-render`, `set-state-in-effect`.
2. Cài `babel-plugin-react-compiler` với `--save-exact`.
3. Bật `reactCompiler: true` (Next.js) hoặc `reactCompilerPreset()` (Vite).
4. Mở React DevTools, kiểm tra badge "Memo ✨" ở các component quan trọng.
5. Chạy e2e test, đặc biệt các flow có `useEffect` gọi API.
6. Không xóa `useMemo`/`useCallback` cũ hàng loạt. Xóa dần khi sửa file đó, và test lại.

Nếu bạn đi phỏng vấn, câu giải thích 30 giây mình dùng: "React Compiler là plugin build-time, đọc component và hook, tự cache giá trị và JSX theo input của chúng. Nó thay phần lớn `useMemo`, `useCallback`, `React.memo`, nhưng chỉ đúng khi code theo Rules of React. Lint của `eslint-plugin-react-hooks` 7 bắt phần lớn các vi phạm đó."

Nguồn: [Giới thiệu React Compiler](https://react.dev/learn/react-compiler/introduction), [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1), [Cài đặt](https://react.dev/learn/react-compiler/installation), [Áp dụng dần](https://react.dev/learn/react-compiler/incremental-adoption), [option `target`](https://react.dev/reference/react-compiler/target), docs Next.js cho [`reactCompiler`](https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler) và [`turbopackRustReactCompiler`](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler), [blog Next.js 16](https://nextjs.org/blog/next-16), [oxc: React Compiler Support](https://oxc.rs/blog/2026-08-18-react-compiler-support), [InfoQ về bản Rust](https://www.infoq.com/news/2026/07/meta-react-compiler-rust/).

Đọc thêm: [React 19.3 có gì mới](/blog/react-19-3/) và [Caching trong Next.js](/blog/nextjs-caching/).
