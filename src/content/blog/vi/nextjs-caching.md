---
title: "Caching trong Next.js: 4 lớp cache, revalidate và \"use cache\""
seoTitle: "Caching trong Next.js 15 và 16: 4 lớp cache, use cache"
description: "Next.js có 4 lớp cache: Request Memoization, Data Cache, Full Route Cache và Router Cache. Bài này giải thích từng lớp bằng một câu và một ví dụ, rồi tới revalidate, Next 15 đã đổi gì, và \"use cache\" với cacheLife, cacheTag ở Next 16."
pubDate: 2026-12-02T08:00:00+07:00
category: nextjs
tags: [nextjs, caching, react, interview]
---

:::tldr
- **Cache là nhớ kết quả để khỏi làm lại.** Next.js có 4 chỗ nhớ: Router Cache trên trình duyệt, còn Full Route Cache, Data Cache và Request Memoization nằm trên server.
- **Request Memoization** gộp các fetch trùng nhau trong **một lần render**. **Data Cache** nhớ kết quả fetch qua **nhiều request và nhiều user**.
- **Full Route Cache** nhớ cả trang tĩnh (HTML + RSC payload) từ lúc build. **Router Cache** nhớ các trang đã xem trên trình duyệt, F5 là mất.
- **Revalidate** là bỏ bản cũ: theo giờ (`revalidate: 60`) hoặc theo sự kiện (`revalidatePath`, `revalidateTag`).
- **Next 15** bỏ cache mặc định: fetch, GET Route Handler và trang động trong Router Cache không tự cache nữa.
- **Next 16** có `"use cache"` (bật bằng `cacheComponents: true`): mọi thứ động mặc định, muốn cache thì ghi rõ, kèm `cacheLife` và `cacheTag`.
:::

Câu "Next.js caching hoạt động thế nào?" mình từng trả lời dở trong một buổi phỏng vấn. Mình biết tên API, đọc docs nhiều lần, nhưng khi phải nói thành lời thì lan man từ `staleTimes` sang `unstable_cache` mà chưa nói được câu cơ bản nhất.

Nên bài này đi từ đơn giản lên. Mỗi phần mở đầu bằng một câu định nghĩa, một ví dụ, và khi nào nên dùng. Bấm **TL;DR** ở trên nếu chỉ cần ôn nhanh, chọn **Mở rộng** nếu muốn đọc phần sâu.

## Giải thích trong 30 giây

> Next.js có 4 lớp cache. Trên trình duyệt có Router Cache nhớ các trang đã xem. Trên server có Full Route Cache nhớ cả trang đã render, Data Cache nhớ kết quả fetch qua nhiều request, và Request Memoization chỉ gộp các fetch trùng nhau trong một lần render. Từ Next 15 fetch không còn tự cache, còn Next 16 có `"use cache"` để mình chủ động chọn cái gì được cache.

Dễ nhớ nhất là đi theo đường đi của một request, từ trình duyệt vào tới database:

```mermaid
flowchart TD
  B[Trình duyệt: Router Cache] -->|chưa có, gọi server| R[Server: Full Route Cache]
  R -->|trang động hoặc chưa có, render| M[Khi render: Request Memoization]
  M -->|chưa gọi lần nào trong lần render này| D[Server: Data Cache]
  D -->|chưa có hoặc hết hạn| S[API, database, CMS]
```

| Lớp | Nhớ cái gì | Ở đâu | Sống bao lâu |
| --- | --- | --- | --- |
| Request Memoization | Kết quả fetch GET, hàm bọc `React.cache` | Server | 1 lần render |
| Data Cache | Kết quả fetch | Server | Qua nhiều request, cả khi deploy |
| Full Route Cache | HTML + RSC payload của route tĩnh | Server | Tới lần deploy sau hoặc khi revalidate |
| Router Cache | RSC payload | Trình duyệt | Tới khi F5 |

Một lưu ý trước khi đi tiếp: có 3 thời kỳ khác nhau. Next 13–14 cache mặc định. Next 15 giữ 4 lớp nhưng bỏ cache mặc định. Next 16 có thêm mô hình Cache Components với `"use cache"`. Khi phỏng vấn, mình nói rõ đang nói về bản nào.

## Request Memoization: gộp fetch trùng trong một lần render

**Một câu:** trong một lần render, cùng một fetch (cùng URL, cùng option) gọi nhiều lần thì chỉ chạy thật một lần.

Ví dụ: layout, header và page cùng cần thông tin user. Mỗi component cứ gọi `getUser()` ở chỗ nó cần, không phải fetch ở trên rồi truyền props xuống ba tầng. Ra ngoài vẫn chỉ có một request.

Với code không dùng fetch (Prisma, SDK), bọc bằng `React.cache`:

```ts
import { cache } from "react";

export const getUser = cache(async (id: string) => {
  return db.user.findUnique({ where: { id } });
});
// Gọi getUser("1") ở layout, header, page: chỉ 1 query trong 1 request.
```

**Dùng khi** nhiều component cùng cần một dữ liệu. **Đừng trông vào nó** để nhớ qua nhiều request: render xong là nó quên. Nó cũng chỉ áp dụng cho GET trong cây React, không áp dụng cho Route Handler.

## Data Cache: nhớ kết quả fetch cho mọi người

**Một câu:** kho trên server nhớ kết quả fetch, dùng chung cho mọi user và mọi request, kể cả sau khi deploy.

Ví dụ: danh sách 34 tỉnh thành lấy từ CMS. Fetch một lần, cache một ngày, mười nghìn người vào cũng không gọi CMS thêm lần nào.

```ts
// Next 15: mặc định KHÔNG cache, muốn cache phải ghi rõ
await fetch(url, { cache: "force-cache" }); // cache tới khi revalidate
await fetch(url, { next: { revalidate: 3600 } }); // làm mới sau 1 giờ
await fetch(url, { next: { tags: ["provinces"] } }); // gắn tag để xoá theo yêu cầu
await fetch(url, { cache: "no-store" }); // luôn gọi thật
```

**Dùng khi** dữ liệu chung và ít đổi: danh mục, bài viết, cấu hình. **Không dùng khi** dữ liệu riêng của từng user hoặc phải luôn mới, ví dụ số dư, giỏ hàng.

Nếu bị hỏi memoization khác Data Cache chỗ nào, mình trả lời một dòng: memoization sống trong một lần render, Data Cache sống qua nhiều request.

## Full Route Cache: cả trang dựng sẵn

**Một câu:** trang tĩnh được render lúc build, Next lưu nguyên HTML và RSC payload, ai vào cũng nhận bản đó.

Ví dụ: trang giới thiệu, trang bài blog. Build một lần, phục vụ gần như file tĩnh.

Trang tĩnh hay động là do **trang dùng gì**. Gọi `cookies()`, `headers()` hoặc đọc `searchParams` thì route thành động và không vào Full Route Cache. Ép bằng tay thì có `export const dynamic = "force-dynamic"`.

Đây là nguồn của một bug rất quen: chạy `next dev` thấy dữ liệu mới, lên production lại thấy dữ liệu cũ. Dev render lại mỗi request, còn bản build có Full Route Cache. Muốn thử đúng hành vi cache thì chạy `next build && next start`, và xem output của `next build` để biết route nào tĩnh, route nào động.

## Router Cache: trang đã xem nằm trên trình duyệt

**Một câu:** bộ nhớ trên trình duyệt giữ các trang đã xem và đã prefetch, để chuyển trang hay bấm Back là hiện ngay.

Ví dụ: `<Link>` xuất hiện trong viewport thì Next prefetch trang đích. Bấm vào là hiện luôn, không chờ server.

Lớp này tự chạy. Thứ cần biết là cách xoá nó, vì đây là chỗ hay gây ra "sửa xong mà màn hình vẫn hiện bản cũ":

- Gọi `revalidatePath`, `revalidateTag` (hoặc `updateTag` ở Next 16) **trong Server Action**.
- Gọi `router.refresh()` ở client.
- Set hoặc xoá cookie trong Server Action.

Gọi `revalidatePath` trong Route Handler thì xoá được cache trên server, nhưng không xoá ngay Router Cache của trình duyệt đang mở, vì Route Handler không gắn với một lần điều hướng nào.

## Revalidate: theo giờ hay theo sự kiện

**Một câu:** revalidate là bảo Next bỏ bản cache cũ. Có hai cách: hẹn giờ, hoặc có ai sửa thì xoá ngay.

Ví dụ: giá vàng thì hẹn giờ 60 giây. Bài blog thì khi CMS bấm Publish, webhook gọi `revalidateTag("posts")`.

```ts
// Theo giờ: cả route, hoặc từng fetch
export const revalidate = 60;
await fetch(url, { next: { revalidate: 60, tags: ["posts"] } });
```

```ts
// Theo sự kiện: trong Server Action
"use server";
import { revalidatePath, revalidateTag } from "next/cache";

export async function createPost(data: FormData) {
  await db.post.create({ data: { title: String(data.get("title")) } });
  revalidateTag("posts", "max"); // Next 16. Ở Next 15 là revalidateTag("posts")
  // hoặc revalidatePath("/posts")
}
```

Hẹn giờ là stale-while-revalidate: hết hạn rồi thì request đầu tiên vẫn nhận bản cũ, Next làm mới ở nền, request sau mới thấy bản mới.

`revalidatePath` xoá theo **đường dẫn**, `revalidateTag` xoá theo **dữ liệu**. Mình ưu tiên tag. Một bài viết có thể hiện ở trang chủ, trang danh mục và trang chi tiết. Gắn tag `post-123` thì một lệnh làm mới hết, không cần nhớ đủ ba path.

## Next 15 đã đổi gì

Next 14 cache quá nhiều thứ mặc định, nên dev hay gặp dữ liệu cũ mà không biết vì sao. Next 15 đảo lại:

| Thứ | Next 14 | Next 15 |
| --- | --- | --- |
| `fetch()` không truyền option | Cache | Không cache |
| GET Route Handler | Cache | Không cache |
| Trang động trong Router Cache | Giữ 30 giây | Giữ 0 giây |

Một chi tiết hay bị hỏi xoáy: fetch không cache **không có nghĩa** là trang luôn động. Nếu trang không dùng API động nào, Next 15 vẫn prerender nó lúc build, và kết quả nằm trong Full Route Cache. Muốn trang luôn động thì dùng `cookies()`, `headers()`, `connection()` hoặc `dynamic = "force-dynamic"`.

## Next 16: `"use cache"`, `cacheLife`, `cacheTag`

**Một câu:** ghi `"use cache"` ở đầu một hàm hoặc component thì Next nhớ kết quả của nó. `cacheLife` nói nhớ bao lâu, `cacheTag` gắn nhãn để xoá.

Bật trong `next.config.ts`:

```ts
const nextConfig = {
  cacheComponents: true,
};

export default nextConfig;
```

Cờ này thay cho `experimental.dynamicIO` và `experimental.ppr` trước đây. `"use cache"` ổn định từ Next 16.0. Từ 16.4 `create-next-app` bật sẵn, và docs nói Next 17 sẽ bật mặc định.

Khi bật, cách nghĩ đổi hẳn: **mọi thứ động mặc định**. Mỗi đoạn dữ liệu chỉ có hai lựa chọn: cache bằng `"use cache"`, hoặc bọc trong `<Suspense>` để stream lúc request. Không làm cái nào thì dev overlay báo lỗi route bị chặn. Phần đã cache cộng với fallback của Suspense thành **static shell** trả về ngay, phần còn lại stream vào sau. Đó là Partial Prerendering.

```tsx
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";

async function PostList({ category }: { category: string }) {
  "use cache";
  cacheLife("hours");
  cacheTag("posts", `posts-${category}`);
  const posts = await getPosts(category);
  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}

export default function Home() {
  return (
    <>
      <PostList category="news" /> {/* vào static shell */}
      <Suspense fallback={<CartSkeleton />}>
        <Cart /> {/* đọc cookies(), stream lúc request */}
      </Suspense>
    </>
  );
}
```

`"use cache"` đặt được ở ba chỗ: đầu một hàm async, đầu một component, hoặc dòng đầu của cả file (page, layout).

**Dùng khi** muốn cache bất cứ thứ gì: query database, component, cả trang. Không chỉ fetch như trước. **Không dùng khi** hàm cần `cookies()` hoặc `headers()`. Đọc chúng ở ngoài rồi truyền giá trị vào làm tham số, hoặc để phần đó động.

Lý do cấm đọc cookie bên trong rất đơn giản: kết quả cache được dùng chung cho nhiều người. Đọc cookie bên trong thì dữ liệu của người này có thể trả cho người khác.

### Xoá cache ở Next 16: chọn hàm nào

| Hàm | Gọi ở đâu | Hành vi |
| --- | --- | --- |
| `updateTag(tag)` | Chỉ Server Action | Hết hạn ngay. Người vừa sửa thấy kết quả của mình luôn |
| `revalidateTag(tag, "max")` | Server Action, Route Handler | Trả bản cũ trước, làm mới ở nền |
| `revalidatePath(path)` | Server Action, Route Handler | Xoá theo đường dẫn |
| `refresh()` | Chỉ Server Action | Chỉ tải lại phần không cache, không đụng cache |

Mình nhớ bằng một câu: người vừa sửa cần thấy ngay thì `updateTag`, người khác thấy chậm vài giây cũng được thì `revalidateTag(tag, "max")`. Dạng một tham số `revalidateTag(tag)` đã deprecated ở Next 16, vẫn chạy và hoạt động như hết hạn ngay.

:::advanced
### Cache key được tạo từ gì

Key của `"use cache"` gồm build ID, ID của hàm (hash từ vị trí và chữ ký), **các tham số** (với component là props), và các biến closure mà hàm dùng tới. Vì vậy tham số phải serializable: string, number, object thường, mảng, `Date`, `Map`, `Set`. Class instance, `Symbol` hay `URL` thì không được. Function và `children` chỉ được truyền thẳng qua, không được đọc bên trong.

Hệ quả thực tế với app multi-tenant: truyền `tenantId` làm tham số thì mỗi tenant có cache riêng. Ở một dự án trước, nội dung Contentful được lọc theo field `tenantId`. Nếu hàm lấy dữ liệu đọc tenant từ một biến toàn cục thay vì nhận qua tham số, tenant không nằm trong key, và cache có thể trả nội dung của tenant này cho tenant khác. Tag cũng nên có tenant: `` cacheTag(`tenant-${id}-posts`) `` để xoá riêng từng tenant.

### Các profile của `cacheLife`

Mỗi profile có 3 số. `stale` là trình duyệt dùng lại bao lâu mà không hỏi server. `revalidate` là sau bao lâu server làm mới ở nền. `expire` là quá hạn này thì request phải chờ bản mới.

| Profile | stale | revalidate | expire |
| --- | --- | --- | --- |
| `default` | 5 phút | 15 phút | không hết hạn |
| `seconds` | 30 giây | 1 giây | 1 phút |
| `minutes` | 5 phút | 1 phút | 1 giờ |
| `hours` | 5 phút | 1 giờ | 1 ngày |
| `days` | 5 phút | 1 ngày | 1 tuần |
| `weeks` | 5 phút | 1 tuần | 30 ngày |
| `max` | 5 phút | 30 ngày | 1 năm |

Không gọi `cacheLife` thì dùng `default`, nhưng docs khuyên luôn ghi rõ. Có thể truyền object `cacheLife({ stale: 3600, revalidate: 900, expire: 86400 })` (đơn vị giây) hoặc khai báo profile riêng trong `next.config`. `expire` phải lớn hơn `revalidate`. Cache quá ngắn (như `seconds`) bị coi là động và cần `<Suspense>` bao ngoài.

### `"use cache: remote"` và `"use cache: private"`

`"use cache"` mặc định lưu trong bộ nhớ LRU của server. Self-host thì giữ được qua các request. Trên serverless, mỗi instance có bộ nhớ riêng nên entry thường không sống lâu.

`"use cache: remote"` lưu vào cache bền dùng chung như Redis hay KV mà nền tảng cung cấp. Tốn thêm một lượt mạng nhưng nhiều instance đọc chung được.

`"use cache: private"` cho phép đọc `cookies()` và `headers()` bên trong. Nó không lưu trên server, chỉ trình duyệt giữ kết quả theo `stale`. Dùng khi thật sự khó tách phần đọc cookie ra ngoài. Mình vẫn ưu tiên tách ra trước.

### Từ mô hình cũ sang Cache Components

| Mô hình cũ | Cache Components |
| --- | --- |
| `cache: "force-cache"`, `unstable_cache` | `"use cache"` |
| `export const revalidate = 60` | `cacheLife(...)` |
| `next: { tags: [...] }` | `cacheTag(...)` |
| `dynamic = "force-dynamic"` | Không cần, mặc định đã động. Bọc `<Suspense>` |
| `dynamic = "force-static"` | `"use cache"` ở page hoặc layout |
| `experimental.staleTimes` | Giá trị `stale` trong `cacheLife` |

Docs có hướng dẫn riêng "Migrating to Cache Components" cho việc chuyển các route segment config này.
:::

:::advanced
### Những câu nói sai hay bị trừ điểm

- "Next 15 không còn cache gì nữa." Sai: Next 15 bỏ cache **mặc định**, vẫn còn 4 lớp và trang tĩnh vẫn được prerender.
- "Request Memoization dùng chung giữa các user." Sai: nó chỉ sống trong một lần render.
- "Router Cache nằm trên server." Sai: nó ở bộ nhớ trình duyệt.
- "Dùng `"use cache"` là xong." Thiếu: phải bật `cacheComponents: true`.

### Trang admin có nên cache không

Phần lớn là không. Trang quản trị cần dữ liệu đúng và lọc theo quyền từng người, nên mình để động: bảng giao dịch, danh sách user, báo cáo. Chỉ cache dữ liệu tham chiếu ít đổi như danh mục, cấu hình, danh sách quốc gia, gắn tag, và gọi `updateTag` khi có người sửa ở trang cấu hình. Dữ liệu theo quyền thì không bao giờ đưa vào cache dùng chung.

### Khi không chắc, nghĩ theo 3 câu hỏi

Dữ liệu này của ai, chung hay riêng? Bao lâu đổi một lần? Ai cần thấy thay đổi ngay? Từ ba câu đó chọn: không cache, cache theo giờ, hay cache rồi xoá theo tag. Người phỏng vấn thường quan tâm cách nghĩ này hơn việc nhớ đúng tên API.
:::

## Nếu được hỏi "Next.js caching hoạt động thế nào?"

> Next.js có 4 lớp cache. Request Memoization gộp fetch trùng trong một lần render. Data Cache nhớ kết quả fetch qua nhiều request. Full Route Cache nhớ cả trang tĩnh từ lúc build. Router Cache nằm trên trình duyệt, nhớ các trang đã xem. Muốn làm mới thì revalidate theo giờ, hoặc theo sự kiện bằng `revalidateTag`, `revalidatePath` trong Server Action. Next 15 bỏ cache mặc định, còn Next 16 có `"use cache"` với `cacheLife` và `cacheTag` để mình chọn rõ cái gì được cache. Dữ liệu chung, ít đổi thì mình cache và gắn tag. Dữ liệu riêng từng user thì để động.

Nói thành tiếng khoảng 30–40 giây. Người hỏi muốn nghe thêm thì lúc đó mới kể tới `updateTag`, `cacheLife` hay Partial Prerendering.

Nguồn mình đối chiếu: [Caching trong Next.js 15](https://nextjs.org/docs/15/app/guides/caching), [Caching](https://nextjs.org/docs/app/getting-started/caching) và [Revalidating](https://nextjs.org/docs/app/getting-started/revalidating) của Next 16, [`use cache`](https://nextjs.org/docs/app/api-reference/directives/use-cache), [`cacheLife`](https://nextjs.org/docs/app/api-reference/functions/cacheLife), [`revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) và bài [Next.js 16](https://nextjs.org/blog/next-16).
