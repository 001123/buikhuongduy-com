---
title: "React 19.3 có gì mới? Tính năng nào đáng dùng ngay"
seoTitle: "React 19.3 có gì mới? Tính năng nào đáng dùng ngay"
description: "Tóm tắt React 19.3: <ViewTransition> và Fragment ref chính thức stable, addTransitionType, animate Suspense, use(browser()) thay cho pattern mounted, render Context thẳng trong Server Component, hỗ trợ Trusted Types. Kèm code ví dụ đã chạy thử với react@19.3.1 và danh sách nên áp dụng gì trước."
pubDate: 2026-12-09T12:30:00+07:00
category: react
tags: [react, react-19, release, view-transitions, server-components]
---

:::tldr
- **React 19.3** ra ngày 9/9/2026, bản mới nhất hiện tại là **19.3.1** (14/10/2026). Cài: `npm install react@latest react-dom@latest`.
- **`<ViewTransition>`** và **Fragment ref** chính thức stable, sau hơn một năm nằm ở bản experimental.
- **`addTransitionType`** gắn "lý do" cho một update, để cùng một state change có animation khác nhau (ví dụ next / previous).
- Bọc `<Suspense>` trong `<ViewTransition>` để animate từ fallback sang nội dung thật. Ảnh và font bên trong cũng chờ load xong mới hiện.
- **`use(browser())`** từ `react-dom`: cách chính thức để một component chỉ render ở client. Thay được pattern `mounted` + `useEffect`.
- Server Component giờ render được **`<Context value={...}>`** trực tiếp, không cần viết component `Provider` bọc ngoài.
- React không còn ép giá trị **Trusted Types** về string.
- Mình nên dùng ngay: `use(browser())`, Context trong RSC, Fragment ref. `<ViewTransition>` thì nên dùng, nhưng ít và có chủ đích.
:::

Ngày 9/9/2026, team React công bố [React 19.3](https://react.dev/blog/2026/09/09/react-19-3). Bài gốc có nhiều demo tương tác, nhưng đọc xong vẫn phải tự hỏi: cái nào dùng được ngay trong project thật?

Mình cài `react@19.3.1`, `react-dom@19.3.1` và `@types/react@19.3.3`, viết lại các ví dụ bằng TSX, chạy `tsc --strict` và thử SSR. Bài này đi qua từng tính năng, rồi chốt lại nên áp dụng gì trước.

## `<ViewTransition>`: animation khi component vào, ra, đổi chỗ

`<ViewTransition>` bọc quanh một phần UI. Khi phần đó thay đổi trong một **Transition**, React dùng [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) của trình duyệt để animate. Mặc định là hiệu ứng cross-fade.

React tự chọn loại animation:

- **enter**: `<ViewTransition>` được mount.
- **exit**: nó bị unmount.
- **update**: con bên trong đổi style hoặc nội dung.
- **share**: một `<ViewTransition>` có `name` bị gỡ ở chỗ này và xuất hiện ở chỗ khác (kiểu shared element).

Điểm dễ quên nhất: **chỉ update nằm trong Transition mới có animation**. `setState` thường được coi là urgent nên cập nhật ngay, không animate. Những update có animation là update trong `startTransition`, lúc `<Suspense>` hiện nội dung thật, và update từ `useDeferredValue`.

```tsx
import { ViewTransition, startTransition, useState } from 'react';

export function Toggle() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => {
          // Bọc trong startTransition thì mới có animation
          startTransition(() => setOpen((o) => !o));
        }}
      >
        Mở panel
      </button>

      {open && (
        // enter/exit nhận tên class, mình tự viết animation bằng CSS
        <ViewTransition enter="slide-in" exit="slide-out">
          <aside>Panel</aside>
        </ViewTransition>
      )}
    </>
  );
}
```

Tên class được map sang pseudo-element của View Transition API:

```css
/* Panel trượt vào khi mount */
::view-transition-new(.slide-in) {
  animation: 250ms ease-out both slide-from-right;
}

/* Panel trượt ra khi unmount */
::view-transition-old(.slide-out) {
  animation: 200ms ease-in both slide-to-right;
}

@keyframes slide-from-right { from { transform: translateX(100%); } }
@keyframes slide-to-right { to { transform: translateX(100%); } }

/* Người dùng bật giảm chuyển động thì tắt animation */
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }
}
```

Nếu cần điều khiển bằng JavaScript, `<ViewTransition>` có các prop `onEnter`, `onExit`, `onUpdate`, `onShare` để chạy [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API).

Giới hạn hiện tại: `<ViewTransition>` mới chạy trên DOM. React Native và các nền tảng khác vẫn đang làm.

## `addTransitionType`: cùng một state, hai kiểu animation

Ví dụ trong bài gốc là carousel. Bấm next hay bấm previous thì `currentSlide` cũng đổi, nhưng animation phải ngược chiều nhau. `addTransitionType` cho bạn gắn nhãn vào update:

```tsx
import { ViewTransition, addTransitionType, startTransition, useState } from 'react';

export function Carousel({ slides }: { slides: string[] }) {
  const [index, setIndex] = useState(0);

  function go(direction: 'next' | 'previous') {
    startTransition(() => {
      // Gắn nhãn cho update này, React đọc nhãn để chọn animation
      addTransitionType(direction);
      setIndex((i) =>
        direction === 'next'
          ? (i + 1) % slides.length
          : (i - 1 + slides.length) % slides.length,
      );
    });
  }

  return (
    <>
      {/* key đổi thì slide cũ exit, slide mới enter */}
      <ViewTransition
        key={index}
        enter={{ next: 'from-right', previous: 'from-left', default: 'none' }}
        exit={{ next: 'to-left', previous: 'to-right', default: 'none' }}
      >
        <img src={slides[index]} alt="" />
      </ViewTransition>

      <button onClick={() => go('previous')}>Trước</button>
      <button onClick={() => go('next')}>Sau</button>
    </>
  );
}
```

`default: 'none'` nghĩa là update không có nhãn nào khớp thì không animate. Mình thấy nên luôn khai báo `default` để tránh animation lạ khi có update khác chạm vào component.

React cũng đưa các nhãn này thành view transition type của trình duyệt, nên CSS có thể bắt bằng `:active-view-transition-type(next)` nếu bạn thích viết hết ở CSS.

## Animate Suspense, ảnh và font

Bọc `<Suspense>` trong `<ViewTransition>` thì khi dữ liệu về, React chạy animation **update** từ fallback sang nội dung thật.

Bài gốc chỉ ra một cái bẫy: nếu để mặc định, fallback cũng fade in, và nội dung đã cache (lẽ ra hiện ngay) cũng bị animate. Ba nguyên tắc team React đưa ra:

- Fallback hiện ngay, không animation.
- Từ fallback sang nội dung thật thì có animation.
- Con không suspend thì hiện ngay, không animation.

Code để làm đúng như vậy:

```tsx
import { Suspense, ViewTransition, type ReactNode } from 'react';

export function Section({ children }: { children: ReactNode }) {
  return (
    // Chỉ animate lúc fallback đổi sang nội dung thật, còn lại tắt hết
    <ViewTransition update="auto" default="none">
      <Suspense fallback={<p>Đang tải...</p>}>{children}</Suspense>
    </ViewTransition>
  );
}
```

Phần mình thấy hay nhất: `<img>` và `<style href precedence>` (font) nằm trong `<ViewTransition>` sẽ **trigger Suspense** trong lúc tải. Nghĩa là thay vì thấy layout nhảy khi ảnh về, hoặc chữ đổi font giữa chừng, bạn thấy fallback rồi animate sang bản hoàn chỉnh. Trước đây muốn vậy phải tự preload ảnh bằng `new Image()` rồi tự quản state.

## Fragment ref: lấy ref cho một nhóm phần tử mà không thêm `<div>`

Bạn có một component render nhiều phần tử anh em (sibling), hoặc bọc component bên thứ ba không forward `ref`. Muốn đo kích thước, theo dõi visibility, hay focus vào đó thì trước đây phải bọc thêm `<div>`. Cái `<div>` đó hay làm vỡ flex, grid hoặc CSS selector.

19.3 cho truyền `ref` thẳng vào `<Fragment>`. Ref nhận về một `FragmentInstance` với các method:

- `addEventListener`, `removeEventListener`, `dispatchEvent` cho các con cấp một.
- `focus`, `focusLast`, `blur`: focus đi theo depth-first qua các con lồng nhau.
- `observeUsing`, `unobserveUsing`: gắn `IntersectionObserver` hoặc `ResizeObserver`.
- `getClientRects`, `getRootNode`, `compareDocumentPosition`, `scrollIntoView`.

Component `InView` giống ví dụ trong bài gốc, viết bằng TypeScript:

```tsx
import { Fragment, useEffect, useRef, type FragmentInstance, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  onChange: (visible: boolean) => void;
};

export function InView({ children, onChange }: Props) {
  const ref = useRef<FragmentInstance>(null);

  useEffect(() => {
    const fragment = ref.current;
    if (!fragment) return;

    const observer = new IntersectionObserver((entries) => {
      // Chỉ cần một con lọt vào viewport là coi như đang hiển thị
      onChange(entries.some((e) => e.isIntersecting));
    });

    // Observer theo dõi từng con cấp một của Fragment
    fragment.observeUsing(observer);
    return () => {
      fragment.unobserveUsing(observer);
      observer.disconnect();
    };
  }, [onChange]);

  // Không thêm DOM node nào, layout giữ nguyên
  return <Fragment ref={ref}>{children}</Fragment>;
}
```

Lưu ý về type: `FragmentInstance` import từ `react`, còn các method DOM ở trên được `@types/react-dom` bổ sung vào. Project phải có cả hai package types bản 19.3 thì `observeUsing` mới có type.

Mình thấy cái này hợp với design system: component `Tooltip`, `Popover` hay `InView` giờ nhận `children` bất kỳ mà không bắt người dùng forward ref.

## `use(browser())`: component chỉ render ở client

Có những component không có gì ý nghĩa để render ở server: đọc `localStorage`, timezone của người dùng, `window.matchMedia`... Trước đây có hai cách quen thuộc, và cả hai đều có vấn đề:

```tsx
// Cách cũ 1: cờ mounted. Render hai lần, dễ quên, phải lặp lại khắp nơi
const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);
if (!mounted) return null;

// Cách cũ 2: check window. Server và client ra HTML khác nhau, gây hydration mismatch
if (typeof window === 'undefined') return null;
```

19.3 thêm `browser()` vào `react-dom`:

```tsx
import { Suspense, use } from 'react';
import { browser } from 'react-dom';

function TimeZone() {
  // Ở server: suspend, HTML chứa fallback của Suspense gần nhất
  // Ở client: không suspend, render bình thường sau hydration
  use(browser());

  return <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>;
}

export function Footer() {
  return (
    <Suspense fallback={<span>Đang xác định múi giờ...</span>}>
      <TimeZone />
    </Suspense>
  );
}
```

Mình chạy `renderToReadableStream` với `react-dom@19.3.1` (bản test dùng fallback `<i>loading</i>`). HTML trả về chứa fallback và một marker báo React chuyển sang render ở client:

```html
<!--$!--><template data-msg="Switched to client rendering because a component requested it." ...></template><i>loading</i><!--/$-->
```

Vì là `use`, bạn gọi được trong `if` hoặc sau early return. Ví dụ chỉ suspend khi không có giá trị mặc định:

```tsx
function TimeZone({ defaultValue }: { defaultValue?: string }) {
  if (defaultValue) {
    // Có giá trị từ server (ví dụ cookie) thì render luôn ở server
    return <span>{defaultValue}</span>;
  }
  use(browser());
  return <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>;
}
```

Bài gốc cũng gợi ý dùng cách này trong data hook: chỉ gọi `use(browser())` khi `options.initialData === undefined`. Có initial data thì vẫn SSR bình thường.

Một chi tiết mình thấy trong file `.d.ts` mà bài gốc không nhắc: `browser(reason?)` nhận một `reason` tùy chọn (string hoặc function). Khi SSR, React dùng nó làm `cause` cho recoverable error, giúp bạn biết component nào đã đẩy phần UI sang client.

## Server Component render Context trực tiếp

Server Component không **tạo** được Context, nhưng giờ **render** được Context import từ một module `'use client'`. Kiểu wrapper `UserProvider` viết ra chỉ để chuyển data từ server xuống client tree không còn cần nữa.

Trước:

```tsx
// user-context.tsx
'use client';
import { createContext, type ReactNode } from 'react';

export const UserContext = createContext<User | null>(null);

// Component này tồn tại chỉ để Server Component dùng được Context
export function UserProvider({ currentUser, children }: { currentUser: User; children: ReactNode }) {
  return <UserContext value={currentUser}>{children}</UserContext>;
}
```

Sau:

```tsx
// user-context.tsx
'use client';
import { createContext } from 'react';

export const UserContext = createContext<User | null>(null);
```

```tsx
// layout.tsx (Server Component)
import type { ReactNode } from 'react';
import { UserContext } from './user-context';

export async function Layout({ children }: { children: ReactNode }) {
  const currentUser = await getCurrentUser();

  // Render Context thẳng ở server, không cần wrapper
  return <UserContext value={currentUser}>{children}</UserContext>;
}
```

Bớt được một file trung gian cho mỗi Context. Nhớ là `value` đi qua ranh giới server/client nên phải serialize được (không truyền function hay class instance).

## Trusted Types

Site nào bật CSP `require-trusted-types-for 'script'` thì trình duyệt bắt các sink như `innerHTML` phải nhận `TrustedHTML`, `TrustedScript`, `TrustedScriptURL`. Trước 19.3, React ép giá trị về string bằng `'' + value`, nên object đã được policy kiểm tra lại biến thành string thường và bị trình duyệt chặn.

Giờ React giữ nguyên object, trình duyệt tự kiểm tra:

```tsx
// TypeScript lib.dom chưa có type cho API này, cần cài @types/trusted-types
// Code này chạy ở client (dùng window)
const policy = window.trustedTypes?.createPolicy('app', {
  createHTML: (input) => DOMPurify.sanitize(input),
});

export function Article({ html }: { html: string }) {
  // Trình duyệt chưa hỗ trợ Trusted Types thì vẫn sanitize như cũ
  const safe = policy?.createHTML(html) ?? DOMPurify.sanitize(html);
  // @types/react cho phép __html là string | TrustedHTML
  return <div dangerouslySetInnerHTML={{ __html: safe }} />;
}
```

Không có API mới. Nếu bạn chưa bật Trusted Types thì không cần làm gì.

## Vài thay đổi nhỏ trong changelog nên biết

Changelog của 19.3 dài. Mấy mục mình nghĩ ảnh hưởng tới code thường ngày:

- Các Transition giờ **render độc lập** thay vì gộp vào một lần render. Một Transition chậm không còn giữ chân các Transition không liên quan.
- Strict Mode giờ **chạy effect hai lần cả khi hydrate**, giống root render ở client. Effect nào không cleanup đúng có thể lộ bug lúc dev sau khi nâng cấp.
- Có warning mới khi dùng `use` sai trong điều kiện.
- `react-dom` hỗ trợ `onFullscreenChange`, `onFullscreenError`; event `submit` có `submitter`; `onReset` được gọi khi React tự reset form sau Server Action.
- Event `resize` được gom (batch) tới frame tiếp theo.
- Sửa lỗi `useDeferredValue` bị kẹt ở giá trị cũ, và `useEffectEvent` đọc sai giá trị trong component `forwardRef` / `memo`.
- Sửa crash của `<ViewTransition>` trên Mobile Safari.

:::advanced
### Transition không còn bị "entangle"

Trước đây, nếu hai `startTransition` chạy chồng nhau, React gộp chúng vào cùng một lần render: cái nhanh phải chờ cái chậm. Ví dụ tab A đang load dữ liệu chậm, bạn bấm mở dropdown (cũng là Transition), dropdown phải chờ. Ở 19.3 mỗi Transition render riêng (PR #37290). Nếu bạn từng thêm `flushSync` hoặc tách state ra để "chữa" chuyện này, nên xem lại.

### Activity và các bản sửa liên quan

Nhiều bản sửa trong 19.3 xoay quanh `<Activity>`: `useSyncExternalStore` không còn bỏ sót thay đổi của store khi tree đang hidden, lỗi trong tree hidden không thoát ra ngoài, portal trong tree hidden cũng bị ẩn, `<title>` không còn bị hoist lên `<head>` khi Activity chuyển sang hidden. RSC (Flight) cũng hỗ trợ `<Activity>`. Nếu bạn đang dùng Activity cho tab hoặc màn hình giữ state, nâng lên 19.3 là đáng.

### Server: lỗi giữ được `cause`

`react-server` giờ chuyển `Error.cause` và `AggregateError.errors` xuống client. Error boundary ở client đọc được nguyên nhân gốc thay vì chỉ có message.
:::

## Vậy nên áp dụng gì trước?

Mình xếp theo mức "đáng làm ngay" cho một codebase React/Next.js bình thường:

| Tính năng | Nên dùng? | Khi nào |
|---|---|---|
| `use(browser())` | Dùng ngay | Thay mọi chỗ đang dùng cờ `mounted` hoặc `typeof window` |
| Context trong Server Component | Dùng ngay | Khi framework của bạn đã dùng React 19.3 và có RSC |
| Fragment ref | Dùng khi gặp | Khi đang thêm `<div>` chỉ để lấy ref, nhất là trong design system |
| `<ViewTransition>` + `addTransitionType` | Dùng có chọn lọc | Chuyển trang, mở panel, carousel, list sắp xếp lại |
| `<ViewTransition>` quanh `<Suspense>` | Dùng có chọn lọc | Ảnh lớn, card có avatar, chỗ hay bị layout shift |
| Trusted Types | Chỉ khi cần | Khi site bật CSP `require-trusted-types-for` |

Với `<ViewTransition>`, chính team React khuyên dùng ít. Animation ở khắp nơi làm UI chậm đi trong cảm nhận của người dùng. Mình sẽ bắt đầu từ một chỗ có lợi rõ (ví dụ chuyển giữa list và detail), thêm `prefers-reduced-motion`, rồi đo INP trước và sau.

Checklist nâng cấp mình dùng:

1. `npm install react@latest react-dom@latest @types/react@latest @types/react-dom@latest`.
2. Chạy app ở dev với Strict Mode, xem effect nào chạy sai sau khi hydrate.
3. Tìm `setMounted(true)` và `typeof window` trong component, thay dần bằng `use(browser())`.
4. Tìm các component `XxxProvider` chỉ bọc `<Context value>`, xóa đi nếu chỉ dùng từ Server Component.

Nguồn: [bài React 19.3 trên react.dev](https://react.dev/blog/2026/09/09/react-19-3), tài liệu [`<ViewTransition>`](https://react.dev/reference/react/ViewTransition), [`addTransitionType`](https://react.dev/reference/react/addTransitionType), [`<Fragment>`](https://react.dev/reference/react/Fragment), [`browser`](https://react.dev/reference/react-dom/browser), và [CHANGELOG](https://github.com/react/react/blob/main/CHANGELOG.md).

Đọc thêm: [Caching trong Next.js](/blog/nextjs-caching/) nếu bạn đang dùng Server Component, và [TypeScript Generics](/blog/typescript-generics/) cho phần type của các ví dụ trên.
