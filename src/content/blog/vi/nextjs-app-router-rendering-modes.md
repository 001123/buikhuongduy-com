---
title: "Rendering trong Next.js App Router: Static, Dynamic, Streaming và PPR"
seoTitle: "Next.js App Router Rendering: SSG, SSR, ISR, Streaming, PPR"
description: "Phân biệt Static Rendering, Dynamic Rendering, ISR, Streaming với Suspense và Partial Prerendering (PPR) trong Next.js 15–16, kèm bảng chọn chế độ và lỗi thường gặp trên production."
pubDate: 2026-12-15T08:00:00+07:00
category: nextjs
tags: [nextjs, react, rendering, performance, interview]
draft: false
---

:::tldr
- **Static Rendering (SSG)** render sẵn HTML và RSC payload lúc build. Ai vào cũng nhận cùng một bản, TTFB rất thấp.
- **ISR** giữ tốc độ của trang tĩnh nhưng cho phép làm mới ở nền theo chu kỳ (`revalidate` / `cacheLife`) hoặc theo tag (`revalidateTag`).
- **Dynamic Rendering (SSR)** chạy lại trên server cho từng request, cần cho dữ liệu riêng theo user hoặc thay đổi liên tục.
- **Streaming với `<Suspense>`** gửi phần HTML sẵn sàng xuống trình duyệt trước, phần query chậm đẩy xuống sau thay vì chặn cả trang.
- **Partial Prerendering (PPR)** trong Next.js 16 (bật qua `cacheComponents: true`) gộp phần cache tĩnh thành static shell và stream các vùng động nằm trong `<Suspense>`.
- Quy tắc hay gặp lỗi nhất: chỉ cần một component đọc `cookies()`, `headers()`, `searchParams` hoặc `connection()` mà thiếu `<Suspense>`, cả route sẽ chuyển sang Dynamic Rendering.
:::

Hồi chuyển 9 trang sức khoẻ khu vực (như HelloBacsi, HelloSehat) từ WordPress sang Next.js SSR, tụi mình kéo thời gian tải trang từ 4–5 giây xuống dưới 2 giây với hơn 30 triệu lượt xem mỗi tháng. Tới lúc làm nền tảng bảo hiểm Saladin phục vụ hơn 2 triệu khách hàng, bài toán lại xoay quanh một câu hỏi quen thuộc: màn hình nào nên dựng tĩnh để tải nhanh, màn hình nào bắt buộc render động theo phiên đăng nhập? Chọn sai là thấy ngay hậu quả: TTFB nhảy vọt vì chờ query không cần thiết, hoặc tệ hơn là trả dữ liệu cũ cho người dùng.

Bài này tóm gọn cách các chế độ rendering trong Next.js App Router hoạt động ở bản 15–16, từ Static, ISR, Dynamic tới Streaming và Partial Prerendering. Bạn có thể bấm **TL;DR** ở trên để lướt nhanh ý chính, hoặc bật **Mở rộng** khi muốn đọc các bẫy hiệu năng thực tế trên production.

## Bốn chế độ rendering trên một đường đi request

> Trong Next.js App Router, mỗi route chọn thời điểm sinh HTML theo dữ liệu nó đọc. Static Rendering dựng sẵn lúc build. ISR trả bản tĩnh và làm mới ở nền theo giờ hoặc theo tag. Dynamic Rendering chạy lại trên server cho từng request. Streaming dùng `<Suspense>` để trả phần sẵn sàng trước rồi đẩy phần chậm xuống sau. Tới Next.js 16, Partial Prerendering ghép static shell với các vùng động stream trong cùng một route.

Nhìn theo luồng xử lý một request, sự khác nhau giữa bốn chế độ khá rõ:

```mermaid
flowchart TD
  Req[Request vào route] --> Mode{Chế độ render của route}
  Mode -->|Static| Static[HTML + RSC tạo lúc build]
  Mode -->|ISR| ISR[Trả bản tĩnh, revalidate ở nền]
  Mode -->|Dynamic| Dyn[Render lại trên server mỗi request]
  Mode -->|PPR| Shell[Trả Static Shell ngay lập tức]
  Shell --> Stream[Stream các khối Suspense lúc request]
```

| Chế độ | Thời điểm render | TTFB | Độ tươi dữ liệu | Ví dụ màn hình |
| --- | --- | --- | --- | --- |
| Static Rendering (SSG) | Lúc build | Rất thấp (CDN / cache) | Cố định tới lần deploy sau | Trang giới thiệu, điều khoản, bài blog ít sửa |
| ISR | Lúc build + làm mới nền | Rất thấp | Mới theo chu kỳ hoặc webhook | Trang tin tức, trang sản phẩm, bài viết CMS |
| Dynamic Rendering (SSR) | Mỗi request | Cao hơn (chờ server + DB) | Luôn mới theo request | Trang tìm kiếm có filter, trang tài khoản, checkout |
| Streaming SSR | Mỗi request (gửi từng phần) | Thấp cho phần khung đầu | Luôn mới theo request | Dashboard nhiều widget, trang chi tiết có khối gợi ý chậm |
| Partial Prerendering (PPR) | Shell lúc build + holes lúc request | Rất thấp cho static shell | Tĩnh ở khung chung, mới ở vùng động | Trang sản phẩm hoặc gói bảo hiểm có giỏ hàng riêng |

## Static Rendering và ISR: từ build time tới làm mới nền

Ở Pages Router trước đây, bạn phải khai báo `getStaticProps` để báo với Next.js rằng trang này là tĩnh. Sang App Router, cơ chế gọn hơn nhiều: một route mặc định được prerender lúc build nếu nó không gọi API nào gắn với request hiện tại.

Với các dynamic segment như `/products/[slug]`, bạn khai báo `generateStaticParams` để Next.js biết cần build sẵn những đường dẫn nào. Khi dữ liệu thỉnh thoảng thay đổi (như giá niêm yết hoặc nội dung bài viết từ CMS), bạn bật ISR để server trả bản cũ ngay rồi âm thầm tạo bản mới ở nền theo cơ chế stale-while-revalidate.

```tsx
// app/plans/[slug]/page.tsx (Next.js 15 với revalidate)
export const revalidate = 3600; // làm mới nền sau 1 giờ

export async function generateStaticParams() {
  const plans = await getAllPlanSlugs();
  return plans.map((slug) => ({ slug }));
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const plan = await getPlan(slug);
  return <PlanDetail plan={plan} />;
}
```

Nếu dùng Next.js 16 với `cacheComponents: true`, bạn chuyển từ `export const revalidate` sang directive `"use cache"` kết hợp `cacheLife`:

```tsx
import { cacheLife, cacheTag } from "next/cache";

async function getPlan(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("plans", `plan-${slug}`);
  return db.plan.findUnique({ where: { slug } });
}
```

Mình dùng Static Rendering hoặc ISR cho trang bài viết, landing page chiến dịch marketing, và trang giới thiệu gói dịch vụ ít đổi. Ngược lại, tránh ép tĩnh cho màn hình phụ thuộc quyền truy cập, giỏ hàng hoặc kết quả lọc theo query string phức tạp. Lưu ý nhỏ: ở Next.js 15+, `params` cũng là một `Promise` nên cần `await params`.

## Dynamic Rendering và những API âm thầm bật SSR

Đôi khi bạn nghĩ trang của mình đang tĩnh, nhưng thực tế server đang render lại từng request. Lý do thường nằm ở các Dynamic APIs. Chỉ cần một Server Component trong cây của route gọi bất kỳ API nào sau đây (mà không cô lập trong `<Suspense>` khi dùng PPR), Next.js sẽ chuyển cả route sang Dynamic Rendering:

- `cookies()`: đọc cookie của người dùng hiện tại.
- `headers()`: đọc HTTP header như `User-Agent`, `Accept-Language` hay `x-forwarded-for`.
- `searchParams` (prop truyền vào `page.tsx`): đọc query string như `?page=2&sort=price`.
- `connection()`: hàm mới từ Next.js 15 (thay cho `unstable_noStore`), báo rõ với Next.js rằng component cần chờ kết nối request thật trước khi render.
- `draftMode()`: kiểm tra chế độ xem trước nội dung từ CMS.

Một thay đổi lớn từ Next.js 15 mà nhiều bạn nâng cấp từ bản 14 hay vấp phải: tất cả Dynamic APIs đều là hàm bất đồng bộ. Bạn phải `await cookies()`, `await headers()` và `await searchParams` thay vì đọc trực tiếp như trước.

```tsx
// app/layout.tsx: lỗi hay gặp khiến cả site mất tĩnh
import { headers } from "next/headers";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers(); // Gọi ở Root Layout làm mọi route con thành Dynamic
  const locale = headerList.get("x-locale") ?? "vi";

  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
```

Đặt `await headers()` trong Root Layout là lỗi mình gặp khá nhiều khi review code. Chỉ để lấy một header nhỏ cho toàn trang, mọi bài blog hay landing page bên dưới đều mất Static Rendering và phải chạy server trên từng lượt truy cập. Nếu cần phân loại locale hay tenant, tách đường dẫn theo segment (`/[locale]/...`) hoặc xử lý ở middleware rồi truyền qua route param thường sạch hơn.

## Streaming với `<Suspense>` và `loading.tsx`

Dynamic Rendering giải quyết bài toán dữ liệu tươi, nhưng kéo theo một điểm yếu quen thuộc: trang nhanh nhất cũng chỉ nhanh bằng query chậm nhất. Giả sử trang chi tiết sản phẩm lấy thông tin cơ bản mất 50ms, còn khối gợi ý cá nhân hoá hoặc tồn kho thời gian thực mất 600ms. Với SSR truyền thống, người dùng nhìn màn hình trắng đủ 650ms trước khi nhận byte HTML đầu tiên.

Streaming SSR phá vỡ nút thắt đó. Server gửi ngay phần HTML đã xong cùng trạng thái fallback (skeleton) xuống trình duyệt. Khi query 600ms hoàn tất, server đẩy tiếp đoạn HTML còn lại qua cùng kết nối HTTP và React tự thay vào đúng vị trí.

```mermaid
sequenceDiagram
  participant B as Trình duyệt
  participant S as Next.js Server
  participant DB as Database / API

  Note over B,DB: Dynamic SSR truyền thống
  B->>S: GET /san-pham/123
  S->>DB: Lấy thông tin gói (50ms)
  S->>DB: Lấy gợi ý cá nhân (600ms)
  DB-->>S: Xong cả hai query (650ms)
  S-->>B: Gửi toàn bộ HTML (TTFB ~650ms)

  Note over B,DB: Streaming SSR với Suspense
  B->>S: GET /san-pham/123
  S->>DB: Lấy thông tin gói (50ms)
  DB-->>S: Trả thông tin gói
  S-->>B: Gửi HTML đầu trang + fallback (TTFB ~50ms)
  S->>DB: Lấy gợi ý cá nhân (600ms)
  DB-->>S: Trả gợi ý
  S-->>B: Stream chunk HTML thay thế fallback
```

Trong code, bạn có hai cách bật Streaming. Tạo file `loading.tsx` cùng thư mục với `page.tsx` để Next.js tự bọc toàn bộ trang vào một boundary `<Suspense>`, hoặc chủ động bọc từng phần chậm để giữ nguyên phần nội dung chính hiển thị ngay:

```tsx
import { Suspense } from "react";

async function Recommendations({ planId }: { planId: string }) {
  const items = await getPersonalizedPlans(planId); // query chậm ~600ms
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const plan = await getPlanSummary(id); // query nhanh ~50ms

  return (
    <main>
      <h1>{plan.title}</h1>
      <p>{plan.coverage}</p>

      <Suspense fallback={<p>Đang tải gợi ý phù hợp...</p>}>
        <Recommendations planId={id} />
      </Suspense>
    </main>
  );
}
```

Cách tách này giúp người dùng đọc ngay tiêu đề và quyền lợi chính trong khi khối gợi ý tải phía dưới. Nếu đặt `await getPersonalizedPlans(id)` thẳng trong `PlanDetailPage`, `<Suspense>` bên dưới không có tác dụng gì vì chính component cha đã bị chặn rồi.

## Partial Prerendering (PPR) và `cacheComponents: true` ở Next.js 16

Trước đây, mỗi route chỉ chọn được một phe: hoặc tĩnh cả trang, hoặc động cả trang. Thực tế lại hiếm khi rạch ròi như vậy. Một trang gói bảo hiểm hay trang sản phẩm có 90% nội dung giống nhau cho mọi người (tên gói, bảng quyền lợi, câu hỏi thường gặp), nhưng góc trên bên phải lại có biểu tượng giỏ hàng và trạng thái đăng nhập đọc từ cookie.

Partial Prerendering (PPR) giải bài toán này bằng cách chia một route thành hai phần: **static shell** và **dynamic holes**. Trong Next.js 16, bạn bật cơ chế này bằng cờ `cacheComponents: true` trong `next.config.ts` (chi tiết về `"use cache"`, `cacheLife` và `cacheTag` mình đã viết riêng trong bài [Caching trong Next.js](/blog/nextjs-caching/)).

Khi `cacheComponents: true` được bật:
- Các component hoặc hàm dữ liệu có `"use cache"` được dựng sẵn lúc build và đưa vào static shell.
- Các component đọc `cookies()`, `headers()` hoặc truy vấn dữ liệu thời gian thực nằm trong `<Suspense>`. Fallback của chúng đi vào static shell, còn nội dung thật stream về lúc request.

```tsx
import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife } from "next/cache";

async function PlanBenefits({ slug }: { slug: string }) {
  "use cache";
  cacheLife("hours");
  const plan = await getPlanBySlug(slug);
  return (
    <section>
      <h1>{plan.name}</h1>
      <p>{plan.summary}</p>
    </section>
  );
}

async function UserCartBadge() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("session_id")?.value;
  const count = sessionId ? await getCartCount(sessionId) : 0;
  return <span>Giỏ hàng ({count})</span>;
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main>
      <header>
        <Suspense fallback={<span>Giỏ hàng (...)</span>}>
          <UserCartBadge />
        </Suspense>
      </header>
      <PlanBenefits slug={slug} />
    </main>
  );
}
```

Lúc người dùng bấm vào link, CDN hoặc server trả ngay static shell gồm `PlanBenefits` và khung `Giỏ hàng (...)` với TTFB gần như trang tĩnh. Ngay sau đó, `UserCartBadge` đọc cookie và stream số lượng thật vào đúng chỗ. Bạn giữ được tốc độ cho phần nội dung chung mà vẫn cá nhân hoá được phần riêng của từng user.

:::advanced
### Đọc build output của `next build` để kiểm tra route

Đừng bao giờ đánh giá chế độ rendering qua `next dev`. Chế độ dev render lại mọi request để tiện hot reload, nên một route vô tình thành Dynamic hoặc đang cache sai sẽ rất khó lộ. Cách kiểm tra đúng là chạy `next build && next start` và đọc bảng route summary in ra cuối quá trình build:

```text
Route (app)                  Size
┌ ○ /                        5.2 kB
├ ◐ /plans/[slug]            8.4 kB
└ ƒ /checkout                12.1 kB
```

Ba ký hiệu cần để mắt nhất:
- `○` (**Static**): prerender hoàn toàn lúc build thành HTML + RSC payload.
- `◐` (**Partial Prerender**): có static shell dựng lúc build và một hoặc nhiều dynamic holes stream lúc request.
- `ƒ` (**Dynamic**): render lại toàn bộ trên server cho mỗi request.

Nếu một trang bài viết hay landing page hiện ký hiệu `ƒ` thay vì `○` hoặc `◐`, hãy rà ngược lên các file `layout.tsx` cha xem có chỗ nào gọi `headers()`, `cookies()` hoặc quên bọc `<Suspense>` hay không.

### Chi phí và bẫy hiệu năng thực tế trên production

Streaming và PPR giúp cải thiện TTFB rõ rệt, nhưng vẫn có vài cái bẫy dễ làm chậm trang nếu thiết kế vội.

Đầu tiên là **request waterfall** khi lồng nhiều `<Suspense>` vào nhau. Nếu component A ở ngoài `await` xong mới render ra component B bên trong một `<Suspense>` khác, query của B chỉ bắt đầu sau khi A kết thúc. Khi hai nguồn dữ liệu độc lập, hãy đặt hai `<Suspense>` ngang hàng nhau hoặc khởi chạy promise song song trước khi render.

Thứ hai là kích thước **RSC payload**. Server Component gửi cây dữ liệu đã serialize xuống client để React dựng DOM và hydrate Client Component. Truyền nguyên một object từ database hay CMS (gồm hàng chục field metadata không dùng tới) vào props của Client Component sẽ làm phình HTML và payload stream. Lọc đúng vài field cần hiển thị trước khi truyền qua ranh giới `"use client"`.

Cuối cùng, với các route Dynamic vẫn có thể cache ngắn hạn theo vùng địa lý hoặc theo nhóm người dùng chung (ví dụ trang tìm kiếm công khai không phụ thuộc cookie đăng nhập), bạn có thể kết hợp header `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` ở CDN (như Cloudflare) để giảm tải cho origin server. Chỉ nhớ đừng bao giờ gắn `public` cho response có chứa dữ liệu đọc từ cookie cá nhân.
:::

## Chọn chế độ rendering trong 30 giây

> Mình chọn chế độ rendering theo độ tươi và phạm vi của dữ liệu. Nội dung giống nhau cho mọi người và ít đổi thì dùng Static Rendering hoặc ISR. Dữ liệu riêng từng user hoặc phải luôn mới thì dùng Dynamic Rendering, tách các query chậm vào `<Suspense>` để stream và giữ TTFB thấp. Với Next.js 16, mình bật `cacheComponents: true` để dùng Partial Prerendering: phần nội dung chung gắn `"use cache"` đi vào static shell, còn phần đọc `cookies()` hay `headers()` nằm trong `<Suspense>` và stream lúc request. Trước khi lên production, mình luôn kiểm tra lại bằng `next build` xem ký hiệu route có đúng `○`, `◐` hay `ƒ` như dự tính không.

Đọc thành tiếng đoạn trên mất khoảng 30–40 giây, đủ gọn để trả lời phỏng vấn và cũng là checklist nhanh mỗi lần tạo route mới.

Nguồn đối chiếu từ tài liệu chính thức của Next.js: [Partial Prerendering](https://nextjs.org/docs/app/getting-started/partial-prerendering), [`cacheComponents`](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents) và [Incremental Static Regeneration (ISR)](https://nextjs.org/docs/app/guides/incremental-static-regeneration).
