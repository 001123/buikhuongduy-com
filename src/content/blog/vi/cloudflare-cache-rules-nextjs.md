---
title: "Cấu hình Cloudflare Cache Rules cho Next.js: cách set, lưu ý và best practices"
seoTitle: "Cloudflare Cache Rules cho Next.js: lưu ý và best practices"
description: "Hướng dẫn thiết lập Cloudflare Cache Rules cho ứng dụng Next.js App Router (self-host): thứ tự rule, tôn trọng Cache-Control từ origin, cache /_next/image với Vary, chặn cache poisoning do RSC payload, xử lý on-demand revalidation và cách kiểm tra bằng curl."
pubDate: 2026-12-21T09:00:00+07:00
category: nextjs
tags: [nextjs, cloudflare, caching, cdn, performance]
draft: false
---

:::tldr
- **Cloudflare mặc định không cache HTML và `/_next/image`.** CDN này chỉ cache theo đuôi file tĩnh (`.js`, `.css`, `.png`, `.woff2`...), nên nếu không tạo Cache Rules thì HTML tĩnh/ISR và ảnh đi qua `/_next/image` đều trả `cf-cache-status: DYNAMIC`.
- **Thứ tự Cache Rules ngược với Page Rules cũ:** Cache Rules cộng dồn (stackable), và khi xung đột giữa `Eligible for cache` với `Bypass cache` thì **rule khớp sau cùng thắng**. Đặt rule cho phép cache ở trên, đặt các rule `Bypass` (API, RSC, cookie đăng nhập, Draft Mode) ở cuối.
- **Đừng ép Edge TTL lên HTML.** Luôn chọn `Use cache-control header if present, bypass cache if not` để Cloudflare tuân theo `s-maxage` của trang tĩnh/ISR và tự bỏ qua `private, no-store` của trang động.
- **Bảo vệ RSC Flight payload khỏi cache poisoning:** không bao giờ xoá query string `_rsc` khỏi cache key, và an toàn nhất là bypass cache cho các request mang header `RSC: 1`, `Next-Router-Prefetch`, `Next-Action` hoặc `Accept: text/x-component`.
- **Cache `/_next/image` phải đi kèm `Vary: Accept`:** nếu không phân tách theo `Accept`, Cloudflare có thể trả ảnh AVIF cho trình duyệt không hỗ trợ.
- **`revalidateTag` / `revalidatePath` chỉ xoá cache của Next.js**, không tự xoá cache trên Cloudflare edge. Phải dùng TTL ngắn kèm `stale-while-revalidate`, hoặc gọi Cloudflare Purge Cache API ngay sau khi revalidate.
:::

Khi tự host một ứng dụng Next.js (trên VPS, Docker, Kubernetes hay EC2) rồi bật proxy đám mây cam của Cloudflare phía trước, đa số dev gặp một trong hai tình huống.

Tình huống đầu: bật proxy xong, mở DevTools kiểm tra response header thì thấy mọi trang HTML tĩnh lẫn ảnh `/_next/image` đều dính `cf-cache-status: DYNAMIC`. Traffic vẫn đấm thẳng vào server Node.js như chưa từng có CDN.

Tình huống hai nặng hơn nhiều: thấy vậy liền tạo một rule "Cache Everything" ép Edge TTL 1 giờ cho cả domain. Tải nhanh thật, cho tới lúc người dùng bấm link chuyển trang rồi màn hình hiện nguyên một đống text thô kiểu `1:"$Sreact.fragment"...` (RSC Flight payload), hoặc tệ hơn là tài khoản A thấy dữ liệu đăng nhập của tài khoản B.

Bài này ghi lại bộ Cache Rules mình dùng khi đặt Cloudflare phía trước Next.js App Router, những cái bẫy dễ dính trên production và cách kiểm chứng từng rule bằng `curl`. Nếu bạn cần ôn lại 4 lớp cache bên trong chính Next.js trước khi cấu hình CDN, xem bài [Caching trong Next.js](/blog/nextjs-caching/).

## Phạm vi áp dụng: khi nào cần tự cấu hình Cache Rules?

Bộ hướng dẫn dưới đây nhắm trực tiếp vào trường hợp **self-host Next.js** (Node.js server, container trên ECS/Kubernetes, VM) đứng sau Cloudflare proxy.

Nếu bạn deploy lên **Vercel**, bản thân Vercel Edge Network đã xử lý cache HTML, ISR, `revalidateTag` và RSC theo đúng chuẩn của Next.js. Bật thêm Cloudflare proxy kèm HTML Cache Rules phía trước sẽ tạo ra hai tầng CDN chồng nhau (double caching): mỗi lần revalidate hay purge đều khó đồng bộ.

Nếu bạn chạy Next.js trên Cloudflare Workers qua **OpenNext (`@opennextjs/cloudflare`)**, adapter đã tự quản lý cache bằng R2/KV và Workers Cache API. Đừng tự tạo thêm rule Cache Everything đè lên HTML trong dashboard, vì dễ xung đột với logic của adapter.

## Mặc định Cloudflare làm gì với request của Next.js?

Điểm quan trọng nhất cần nhớ: **Cloudflare mặc định chỉ cache dựa trên phần mở rộng file (file extension)** trong URL, không dựa vào `Content-Type`. Trang HTML không có đuôi file, JSON API và `/_next/image` cũng không có đuôi file, nên mặc định đi thẳng về origin Next.js.

Đường đi của một request khi có Cloudflare đứng trước Next.js trông như thế này:

```mermaid
flowchart TD
  Client["Trình duyệt"] --> CF["Cloudflare Edge (Cache Rules)"]
  CF -->|"HIT"| Client
  CF -->|"MISS / BYPASS / DYNAMIC"| Next["Next.js Server (Origin)"]
  Next -->|"Full Route Cache / Data Cache"| Next
  Next -->|"Trả HTML / RSC / Asset + Cache-Control"| CF
```

Bảng dưới tóm tắt Next.js tự gắn `Cache-Control` gì cho từng nhóm tài nguyên (theo tài liệu chính thức của Next.js 15–16) và Cloudflare phản ứng ra sao khi bạn chưa thêm Cache Rule nào:

| Đường dẫn / Loại route | Header `Cache-Control` mặc định của Next.js | Hành vi mặc định của Cloudflare |
| --- | --- | --- |
| `/_next/static/*` | `public, max-age=31536000, immutable` | Cache sẵn (có đuôi `.js`, `.css`, `.woff2`...) |
| `/_next/image?url=...` | `public, max-age=<minimumCacheTTL>` | Không cache (`DYNAMIC`), vì path không có đuôi file |
| File trong `/public/*` | `public, max-age=0, must-revalidate` | Cache theo đuôi file, nhưng origin ép revalidate mỗi lần |
| Trang Static (SSG) | `s-maxage=31536000` | Không cache (`DYNAMIC`) |
| Trang ISR (`revalidate` / `cacheLife`) | `s-maxage=<revalidate>, stale-while-revalidate=<...>` | Không cache (`DYNAMIC`) |
| Trang Dynamic (SSR) | `private, no-cache, no-store, max-age=0, must-revalidate` | Không cache (`DYNAMIC`) |
| RSC Flight request (`RSC: 1`, `?_rsc=...`) | Giống route tương ứng kèm `Vary: rsc, ...` | Không cache (`DYNAMIC`) |
| `/api/*` (Route Handlers) | Tuỳ bạn set (mặc định không cache từ Next 15) | Không cache (`DYNAMIC`) |

Nhìn bảng này thấy ngay hai chỗ hổng lớn khi self-host: ảnh qua `/_next/image` không được edge cache nên server Node.js phải tốn CPU nén ảnh lặp đi lặp lại, và các trang Static/ISR đã có sẵn `s-maxage` nhưng Cloudflare bỏ qua vì không có đuôi file.

## Luật thứ tự của Cache Rules: rule khớp cuối cùng thắng

Trước khi tạo rule đầu tiên trong Cloudflare Dashboard (**Caching > Cache Rules**), có một quy tắc rất dễ bị lộn nếu bạn từng quen dùng Page Rules cũ.

Ở Page Rules ngày trước, chỉ một rule khớp đầu tiên được áp dụng rồi dừng. **Cache Rules hoạt động ngược lại:**

- Các rule có tính **cộng dồn (stackable)**: nhiều rule cùng khớp một request sẽ chạy lần lượt từ trên xuống dưới.
- Khi hai rule đặt giá trị trái ngược cho cùng một thiết lập (ví dụ rule #1 bật `Eligible for cache`, rule #2 bật `Bypass cache`), **rule khớp sau cùng thắng**.

Ví dụ thực tế: nếu bạn đặt rule "Bypass `/api/*`" ở vị trí #1 và rule "Cache toàn bộ trang HTML" ở vị trí #2 mà biểu thức #2 vô tình khớp luôn `/api/*`, thì rule #2 sẽ đè lên và cache luôn API của bạn.

Vì vậy, thứ tự an toàn nhất luôn là: **các rule bật cache đặt ở trên, các rule Bypass đặt ở dưới cùng làm chốt chặn cuối.**

## Bộ 5 Cache Rules khuyến nghị cho Next.js

Dưới đây là 5 rule đặt đúng theo thứ tự từ trên xuống dưới (số 1 tới số 5). Mình viết sẵn biểu thức (Expression) để bạn bấm **Edit expression** trong dashboard và dán trực tiếp vào.

### Rule 1: Static build assets (`/_next/static/*`)

Mọi file JS, CSS, font và ảnh import tĩnh trong `/_next/static/` đều có content hash trong tên file. Nội dung đổi thì tên file đổi.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/_next/static/")
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** `Use cache-control header if present, use default Cloudflare caching behavior if not` (Next.js đã gửi `max-age=31536000, immutable`)
- **Browser TTL:** `Respect origin`

Mặc dù Cloudflare đã cache sẵn đa số file `.js`/`.css`, tạo rule riêng cho `/_next/static/` giúp đảm bảo mọi asset sinh ra lúc build (kể cả `.json`, `.wasm` hoặc media không nằm trong danh sách đuôi mặc định) đều được giữ lâu ở edge và không bao giờ bị rule khác ghi đè sai TTL.

### Rule 2: Next.js Image Optimization (`/_next/image`)

Đây là rule mang lại hiệu quả giảm tải CPU rõ rệt nhất khi self-host Next.js.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/_next/image")
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** `Use cache-control header if present, bypass cache if not` (tôn trọng `images.minimumCacheTTL` trong `next.config.ts`, nên tăng lên ít nhất `86400` hoặc `2592000` nếu ảnh ít đổi)
- **Browser TTL:** `Respect origin`

**Lưu ý bắt buộc về `Vary: Accept`:** Next.js mặc định chuyển ảnh sang AVIF hoặc WebP tuỳ theo header `Accept` của trình duyệt và trả kèm `Vary: Accept`. Nếu bạn chỉ bật `Eligible for cache` mà không cấu hình `Vary` trên Cloudflare, người đầu tiên dùng Chrome sẽ làm Cloudflare lưu bản AVIF vào cache, rồi người sau dùng trình duyệt cũ (hoặc bot/email client chỉ đọc JPEG/PNG) nhận đúng file AVIF đó và ảnh bị vỡ.

Từ cuối năm 2026, Cloudflare đã mở tính năng cấu hình **`Vary` trong Cache Rules** cho mọi gói từ Free tới Enterprise. Với `/_next/image`, bạn cấu hình `vary` theo hướng normalize `accept` với danh sách MIME type cố định (`image/avif`, `image/webp`, `image/jpeg`, `image/png`) để tách cache theo định dạng ảnh mà vẫn giữ Cache Hit Ratio cao. Nếu đang dùng Cloudflare Pro trở lên và có sẵn Cloudflare Images, bạn cũng có thể dùng custom image loader đẩy việc resize sang Cloudflare thay vì chạy trên server Next.js.

### Rule 3: Trang HTML công khai (Static & ISR)

Chỉ bật cache HTML cho những đường dẫn thực sự công khai (ví dụ `/`, `/blog/*`, `/products/*`, `/docs/*`), hoặc bật theo dạng loại trừ nhưng **bắt buộc** để Next.js quyết định trang nào được cache qua `Cache-Control`.

- **Expression (ví dụ phạm vi an toàn theo allowlist):**
  ```text
  (http.request.uri.path eq "/"
    or starts_with(http.request.uri.path, "/blog/")
    or starts_with(http.request.uri.path, "/products/"))
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** **`Use cache-control header if present, bypass cache if not`** (`bypass_by_default`)
- **Browser TTL:** `Respect origin`

Đọc kỹ tuỳ chọn Edge TTL ở trên. Đó là chốt an toàn lớn nhất của cả bài:

- Khi trang là Static hoặc ISR, Next.js trả `Cache-Control: s-maxage=3600, stale-while-revalidate=...`. Cloudflare đọc được header này và cache đúng 3600 giây.
- Khi trang là Dynamic (có gọi `cookies()`, `headers()`, `connection()` hoặc `force-dynamic`), Next.js trả `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`. Cloudflare thấy `private`/`no-store` sẽ **tự động bỏ qua cache**.
- Khi một response vì lý do nào đó thiếu `Cache-Control`, chế độ `bypass_by_default` đảm bảo Cloudflare không tự ý đoán bừa mà bỏ qua cache luôn.

**Tuyệt đối không chọn** `Ignore cache-control header and use this TTL` (và cũng đừng đặt `Status Code TTL` cho mã 200) trên rule HTML. Cả hai tuỳ chọn này đều **ghi đè và phớt lờ** `Cache-Control: private, no-store` từ Next.js, dễ dẫn tới rò rỉ dữ liệu cá nhân của người dùng này sang người dùng khác.

### Rule 4: Bypass RSC Flight payload, Prefetch và Server Actions

Đây là bẫy đặc thù của Next.js App Router mà người chuyển từ Pages Router (hoặc từ SPA/WordPress) hay dính nhất.

Trong App Router, cùng một URL `/blog/abc` có thể trả hai định dạng hoàn toàn khác nhau:

- Trình duyệt mở trực tiếp hoặc bấm F5: nhận `text/html`.
- Người dùng bấm `<Link href="/blog/abc">` để chuyển trang phía client: trình duyệt gửi kèm header `RSC: 1` (và query string `?_rsc=<hash>`) rồi nhận `text/x-component` (RSC Flight payload).

Next.js gắn thêm `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch` để báo CDN tách hai bản này ra. Nhưng nếu CDN phớt lờ `Vary` hoặc bạn cấu hình Cache Key kiểu `Ignore query string` (làm rụng mất tham số `_rsc`), cache sẽ bị trộn lẫn (cache poisoning): người mở trang bình thường nhận về text Flight thô, còn người điều hướng bằng `<Link>` nhận nhầm HTML khiến Next.js phải hard reload toàn trang.

Cách gọn và ít rủi ro nhất cho đa số app self-host là **chỉ cache lần tải HTML đầu tiên (initial document)** trên Cloudflare, còn các request RSC/prefetch/Server Action đi thẳng về Next.js origin (vốn đã rất nhanh nhờ Full Route Cache / Data Cache của Next.js):

- **Expression:**
  ```text
  http.request.uri.query contains "_rsc"
  or any(http.request.headers["rsc"][*] eq "1")
  or any(http.request.headers["next-router-prefetch"][*] eq "1")
  or any(http.request.headers["next-router-segment-prefetch"][*] ne "")
  or any(http.request.headers["accept"][*] contains "text/x-component")
  or any(http.request.headers["next-action"][*] ne "")
  ```
- **Cache eligibility:** `Bypass cache`

Và ghi nhớ thêm một nguyên tắc: **không bao giờ bật `Ignore query string`** trên các route Next.js, vì Next.js dùng chính `_rsc` làm khoá phân biệt biến thể và sẽ trả về HTTP `307` redirect nếu thấy request RSC thiếu hoặc sai hash `_rsc`.

### Rule 5: Chốt chặn cuối: Bypass API, Auth, Draft Mode và trang riêng tư

Đặt rule này **ở vị trí cuối cùng** để nó thắng mọi rule bật cache ở trên.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/api/")
  or starts_with(http.request.uri.path, "/dashboard")
  or starts_with(http.request.uri.path, "/account")
  or starts_with(http.request.uri.path, "/checkout")
  or starts_with(http.request.uri.path, "/admin")
  or starts_with(http.request.uri.path, "/login")
  or http.cookie contains "__prerender_bypass"
  or http.cookie contains "__next_preview_data"
  or http.cookie contains "authjs.session-token"
  or http.cookie contains "__Secure-authjs.session-token"
  or any(http.request.headers["authorization"][*] ne "")
  ```
- **Cache eligibility:** `Bypass cache`

Thay tên cookie `authjs.session-token` bằng đúng tên session cookie ứng dụng bạn đang dùng (ví dụ `next-auth.session-token`, `sb-access-token`, hoặc `session_id`). Kiểm tra cookie ngay ở tầng Cloudflare Cache Rules đóng vai trò lớp phòng thủ thứ hai (defense-in-depth): kể cả khi ai đó trong team vô tình quên gọi `cookies()` ở một trang cần bảo vệ, hoặc chỉnh sai header trên một route, Cloudflare vẫn không lưu response của user đã đăng nhập.

Còn `__prerender_bypass` và `__next_preview_data` là hai cookie của Next.js Draft Mode / Preview Mode. Nếu không bypass, biên tập viên mở bản nháp từ CMS có thể vừa thấy bản cũ từ edge, vừa gặp rủi ro bản nháp lọt ra ngoài nếu cấu hình TTL bị lệch.

## Các lưu ý thực tế dễ gây bug trên production

Cấu hình xong 5 rule trên là đủ chạy ổn định, nhưng khi đưa lên traffic thật thường lòi ra thêm mấy vấn đề sau.

### 1. `revalidateTag` và `revalidatePath` không tự xoá cache Cloudflare

Đây là nhầm lẫn phổ biến nhất. Khi CMS gọi webhook chạy `revalidateTag("posts", "max")` hoặc `revalidatePath("/blog")`, lệnh đó **chỉ làm mới Data Cache và Full Route Cache bên trong server Next.js**. Cloudflare không hề biết chuyện đó vừa xảy ra và vẫn tiếp tục trả bản HTML cũ cho tới khi hết `s-maxage`.

Có hai cách xử lý thực tế:

1. **Chấp nhận trễ ngắn (đơn giản nhất):** đặt `s-maxage` ở Cloudflare ngắn (ví dụ 60–300 giây) kèm `stale-while-revalidate`. Dữ liệu mới sẽ lên edge sau vài phút mà không cần viết code gọi API purge.
2. **Cần cập nhật gần như tức thì:** sau khi gọi `revalidateTag` / `revalidatePath` trong webhook hoặc Route Handler, gọi thêm [Cloudflare Purge Cache API](https://developers.cloudflare.com/cache/how-to/purge-cache/) cho các URL liên quan (gói Enterprise có thêm `Cache-Tag` để purge theo tag giống hệt `cacheTag` của Next.js).

```ts
// app/api/revalidate/route.ts
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

type CloudflarePurgeResponse = {
  success?: boolean;
  errors?: Array<{ code: number; message: string }>;
};

export async function POST(req: Request) {
  // Thiếu biến env thì dừng luôn, nếu không request không có secret vẫn lọt qua
  const expectedSecret = process.env.REVALIDATE_SECRET;
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "REVALIDATE_SECRET is not configured" },
      { status: 500 }
    );
  }

  const { path, secret } = await req.json();
  if (secret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  // 1. Xoá cache bên trong Next.js origin trước
  // (Nếu dùng tag thay vì path trước khi purge CDN, gọi revalidateTag(tag, { expire: 0 }))
  revalidatePath(path);

  // 2. Sau đó mới purge edge cache trên Cloudflare
  const url = `https://example.com${path}`;
  // fetch sẽ reject khi lỗi mạng, đổi thành null để xử lý chung bên dưới
  const purgeRes = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${process.env.CF_ZONE_ID}/purge_cache`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ files: [url] }),
    }
  ).catch(() => null);

  const purgeData = (await purgeRes
    ?.json()
    .catch(() => null)) as CloudflarePurgeResponse | null | undefined;

  if (!purgeRes?.ok || !purgeData?.success) {
    return NextResponse.json(
      {
        purged: false,
        error: "Cloudflare purge failed",
        errors: purgeData?.errors ?? [],
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ purged: true, url });
}
```

Có bốn điểm dễ vấp khi viết webhook này:

- **Đúng thứ tự hai bước:** luôn gọi `revalidatePath` / `revalidateTag` trước rồi mới purge Cloudflare. Nếu purge Cloudflare trước, request đầu tiên tới edge có thể bắn về origin và kéo lại đúng bản cũ trước khi Next.js kịp làm mới.
- **Đừng dùng `revalidateTag(tag, "max")` trước khi purge CDN:** theo tài liệu [`revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) của Next.js 16, profile `"max"` chạy kiểu stale-while-revalidate. Request đầu tiên về origin sau khi purge vẫn nhận bản cũ trong lúc Next.js làm mới ở nền, khiến Cloudflare cache ngược lại đúng bản cũ đó thêm một vòng Edge TTL. Trong Route Handler / webhook (nơi không dùng được `updateTag`), hãy gọi `revalidateTag(tag, { expire: 0 })` để request đầu tiên chờ bản mới rồi mới trả cho Cloudflare.
- **Xử lý mọi kiểu purge thất bại:** `fetch` reject khi lỗi mạng nhưng vẫn resolve bình thường khi gặp 401/403/429, và theo [Cloudflare Purge API](https://developers.cloudflare.com/api/resources/cache/methods/purge/), chỉ phản hồi HTTP 200 có `success: true` trong JSON mới xác nhận yêu cầu purge được tiếp nhận. Trả `502` khi purge thất bại giúp CMS biết đường retry thay vì im lặng giữ cache cũ. Field tên là `purged` vì lúc đó `revalidatePath` đã chạy rồi, và gọi lại cả webhook vẫn an toàn.
- **Không chạy khi thiếu `REVALIDATE_SECRET`:** nếu server quên đặt biến này, request không gửi `secret` sẽ thành so sánh `undefined` với `undefined` và lọt qua.

### 2. Tách Browser Cache và Edge Cache bằng `Cloudflare-CDN-Cache-Control`

Nếu bạn lỡ trả `Cache-Control: public, max-age=3600` cho trang HTML, thì dù bạn có bấm Purge Everything trên Cloudflare, trình duyệt của người dùng đã từng mở trang đó vẫn ôm bản cũ suốt 1 tiếng mà không hỏi lại server.

Cách chuẩn là giữ trình duyệt luôn kiểm tra lại, còn Cloudflare mới giữ lâu:

```http
Cache-Control: public, max-age=0, must-revalidate
Cloudflare-CDN-Cache-Control: max-age=300, stale-while-revalidate=60
```

Cloudflare đọc `Cloudflare-CDN-Cache-Control` (ưu tiên cao hơn `CDN-Cache-Control` và `Cache-Control`) để quyết định Edge TTL, rồi tự gỡ header riêng này trước khi gửi response về trình duyệt. Trình duyệt chỉ thấy `max-age=0, must-revalidate`, nên ngay khi bạn purge Cloudflare thì người dùng F5 là thấy bản mới ngay.

### 3. File trong `/public` không có hash trong tên

Khác với `/_next/static/*`, các file bạn đặt trong `public/` như `/logo.png`, `/favicon.ico` hay `/og-default.png` giữ nguyên URL cố định. Nếu bạn ghi đè `/logo.png` mới rồi deploy, nhưng lại có rule ép cache ảnh 30 ngày, người dùng sẽ tiếp tục thấy logo cũ tới khi bạn tự purge URL đó. Quy tắc gọn nhất: đổi tên file có version (`/logo-v2.png`) mỗi khi thay đổi, hoặc để nguyên header `max-age=0, must-revalidate` của Next.js cho `/public`.

### 4. `proxy.ts` (trước đây là `middleware.ts`) chạy sau Cloudflare

Khi Cloudflare trả `cf-cache-status: HIT`, request kết thúc ở edge và **không hề chạm tới `proxy.ts` của Next.js**. Mọi logic viết trong `proxy.ts` như redirect theo quốc gia (geo), chọn ngôn ngữ từ `Accept-Language`, chia traffic A/B testing hay kiểm tra cookie đăng nhập đều bị bỏ qua hoàn toàn.

Nếu một đường dẫn phụ thuộc vào `proxy.ts`, hãy thêm nó vào rule `Bypass cache`, hoặc đưa các redirect tĩnh sang **Cloudflare Single Redirects** (chạy trước Cache Rules).

### 5. Tắt các tính năng Cloudflare tự can thiệp HTML/JS

React hydration yêu cầu cây DOM trình duyệt nhận về phải khớp từng node với bản HTML Next.js vừa render trên server. Một số tính năng tối ưu cũ của Cloudflare lại sửa thẳng HTML trên đường đi:

- **Rocket Loader:** viết lại thuộc tính `type` của thẻ `<script>` và tự trì hoãn thứ tự chạy JS, rất dễ làm gãy hydration hoặc router của Next.js. Mình từng bị chính tính năng này phá hỏng View Transitions trên Astro và có ghi lại chi tiết ở bài [Cloudflare Rocket Loader làm hỏng Astro View Transitions](/blog/cloudflare-rocket-loader-breaks-astro-view-transitions/).
- **Email Address Obfuscation:** thay mọi địa chỉ email trong HTML bằng thẻ `<a class="__cf_email__">` kèm script giải mã. Nếu trang React của bạn có hiển thị email liên hệ ở footer, React sẽ báo lỗi `Hydration failed` ngay lập tức.
- **Auto Minify (HTML):** ở các zone cũ còn bật, việc xoá comment HTML (`<!--$-->`, `<!--/$-->`) của React Streaming/Suspense sẽ phá vỡ cơ chế hydration của App Router.

Tắt cả ba mục trên trong Cloudflare Dashboard (**Speed > Optimization** và **Scrape Shield**).

### 6. `Set-Cookie` âm thầm làm mất cache, còn `utm_*` làm vỡ Cache Hit Ratio

Hai lỗi hiệu năng hay bị bỏ sót khi soi analytics sau khi deploy:

- **Response có `Set-Cookie`:** Cloudflare mặc định không cache bất kỳ response nào trả kèm `Set-Cookie` (trừ khi bạn cố tình ép). Nếu một middleware tracking hoặc thư viện analytics vô tình gắn `Set-Cookie` lên cả trang blog công khai, `cf-cache-status` sẽ mãi là `DYNAMIC` dù Cache Rule đã khớp.
- **Query string marketing (`?utm_source=...&fbclid=...`):** Vì ta giữ query string trong Cache Key (để bảo vệ `_rsc`), mỗi link share trên Facebook hay Google Ads với `fbclid`/`gclid` khác nhau sẽ tạo ra một cache entry riêng và bắn thẳng về origin (MISS). Cách xử lý sạch trên mọi gói Cloudflare là dùng **URL Rewrite Rule** (chạy trước Cache Rules) để gỡ các tham số tracking phổ biến trước khi request tới tầng cache, nhưng vẫn giữ nguyên `_rsc` và các query phục vụ lọc/tìm kiếm.

:::advanced
### Dùng `Vary` trên Cloudflare Cache Rules và hướng đi tương lai của Next.js

Trước đây Cloudflare gần như bỏ qua mọi header `Vary` ngoài `Accept-Encoding` (trừ `Vary for images` ở gói Pro trở lên). Hiện tại Cloudflare đã hỗ trợ trường `vary` trực tiếp trong Cache Rules (từ gói Free tới Enterprise) với 3 hành động: `normalize`, `passthrough` và `bypass`.

Ví dụ cấu hình Cache Rules qua Cloudflare API cho `/_next/image` (normalize `Accept` đúng 4 định dạng ảnh, mọi header `Vary` lạ khác thì `bypass`):

```json
{
  "expression": "starts_with(http.request.uri.path, \"/_next/image\")",
  "description": "Cache Next.js optimized images by Accept format",
  "action": "set_cache_settings",
  "action_parameters": {
    "cache": true,
    "edge_ttl": {
      "mode": "bypass_by_default"
    },
    "browser_ttl": {
      "mode": "respect_origin"
    },
    "vary": {
      "default": { "action": "bypass" },
      "headers": {
        "accept": {
          "action": "normalize",
          "media_types": [
            "image/avif",
            "image/webp",
            "image/jpeg",
            "image/png"
          ]
        }
      }
    }
  }
}
```

Với route HTML/RSC của App Router, bạn có thể thắc mắc: liệu có dùng `vary` để cache luôn cả RSC payload không? Về lý thuyết thì có thể đặt `rsc` và `next-router-prefetch` là `passthrough`, nhưng **`next-router-state-tree` có số lượng giá trị cực lớn** (phụ thuộc người dùng đang đứng ở trang nào trước khi bấm link). Nếu đặt `passthrough` cho `next-router-state-tree`, cache sẽ bị phân mảnh mạnh và hit rate tụt sâu, nên Cloudflare cũng khuyên đặt `bypass` cho các header có cardinality cao.

Tin vui là đội Next.js đang xử lý tận gốc bài toán này theo hướng **Pathname-Based Cache Keying**: chuyển mọi biến thể RSC vào thẳng pathname (ví dụ `/my/page.rsc` hay `/my/page.segments/.../segment.segment.rsc` vốn đã chạy sẵn khi bật `cacheComponents: true` với Partial Prerendering ở Next 16). Khi đó CDN chỉ cần cache theo pathname và tôn trọng `Cache-Control` chuẩn mà không cần xử lý header `Vary` phức tạp nữa.

### Quản lý Cache Rules bằng API / Terraform

Chỉnh tay trên dashboard dễ dẫn tới chuyện staging và production lệch rule, hoặc ai đó kéo nhầm thứ tự khiến rule `Bypass` bị đẩy lên trên rule `Eligible for cache`. Khi hệ thống có nhiều môi trường, bạn nên lưu rule dưới dạng code (Terraform `cloudflare_ruleset` với `phase = "http_request_cache_settings"`) và review qua PR như code ứng dụng.

Một chi tiết nhỏ từ docs Cloudflare khi dùng single-file purge: **đừng viết biểu thức Cache Rule giới hạn `http.request.method eq "GET"`** nếu bạn định dùng Purge by URL, vì hệ thống purge nội bộ có thể gửi phương thức khác khiến key không khớp. Mặc định Cloudflare chỉ cache `GET`/`HEAD` nên không cần thêm điều kiện method vào expression.
:::

## Kiểm tra lại bằng `curl` sau khi áp dụng rules

Đừng chỉ tin vào mắt thường trên trình duyệt (vì trình duyệt còn có Disk Cache và Next.js Router Cache chen vào). Mở terminal và chạy bộ 5 lệnh `curl -sI` sau ngay sau khi bật Cache Rules.

```bash
# 1. Kiểm tra static asset: mong đợi HIT và immutable
curl -sI "https://example.com/_next/static/chunks/main.js" \
  | grep -iE "cf-cache-status|cache-control|age"

# 2. Kiểm tra trang HTML công khai (chạy 2 lần liên tiếp):
# Lần 1: MISS (hoặc EXPIRED), lần 2: HIT và age tăng dần
curl -sI "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|cache-control|content-type|age"

# 3. Kiểm tra RSC request: BẮT BUỘC phải là DYNAMIC hoặc BYPASS,
# trả content-type: text/x-component, và KHÔNG làm hỏng HTML ở bước 2
curl -sI -H "RSC: 1" "https://example.com/blog/my-post?_rsc=test123" \
  | grep -iE "cf-cache-status|content-type|vary"

# Gọi lại HTML ngay sau bước 3 để chắc chắn không bị cache poisoning:
curl -sI "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|content-type"
# Mong đợi content-type vẫn là text/html

# 4. Kiểm tra bypass khi có session cookie: mong đợi DYNAMIC hoặc BYPASS
curl -sI -H "Cookie: authjs.session-token=fake-token" "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|cache-control"

# 5. Kiểm tra /_next/image với 2 header Accept khác nhau (chạy mỗi lệnh 2 lần):
curl -sI -H "Accept: image/avif,image/webp,*/*" \
  "https://example.com/_next/image?url=%2Fhero.jpg&w=640&q=75" \
  | grep -iE "cf-cache-status|content-type|vary"

curl -sI -H "Accept: image/jpeg" \
  "https://example.com/_next/image?url=%2Fhero.jpg&w=640&q=75" \
  | grep -iE "cf-cache-status|content-type|vary"
```

Cách đọc nhanh giá trị `cf-cache-status` khi debug:

| `cf-cache-status` | Ý nghĩa thực tế với Next.js |
| --- | --- |
| `HIT` | Phục vụ trực tiếp từ Cloudflare edge, origin Next.js không bị gọi |
| `MISS` | Chưa có ở PoP hiện tại, vừa kéo từ origin về và đã lưu vào edge |
| `STALE` / `UPDATING` | Đang trả bản cũ theo `stale-while-revalidate` và làm mới ở nền |
| `EXPIRED` | Bản cache đã hết hạn, vừa lấy bản mới từ origin |
| `BYPASS` | Có Cache Rule bypass hoặc origin trả `private`/`no-store`/`Set-Cookie` |
| `DYNAMIC` | Không đủ điều kiện cache (mặc định của Cloudflare, hoặc khớp rule Bypass) |

Lưu ý nhỏ từ docs Cloudflare: đôi khi một request khớp đúng rule `Bypass cache` vẫn hiện `DYNAMIC` thay vì `BYPASS` nếu tài nguyên đó vốn không nằm trong danh sách đuôi mặc định của Cloudflare (như HTML hay API). Miễn là nó không hiện `HIT` trên route cần bảo vệ thì rule của bạn đã chạy đúng.

## Tóm gọn quy trình thiết lập an toàn

Nếu mình phải dựng mới Cloudflare Cache Rules cho một dự án Next.js self-host vào ngày mai, mình sẽ làm theo đúng 4 bước:

1. Tắt Rocket Loader, Email Obfuscation và HTML Auto Minify trước để tránh lỗi React hydration.
2. Cấu hình `Cache-Control` (hoặc `Cloudflare-CDN-Cache-Control`) rõ ràng từ phía Next.js, phân tách rõ trang nào Static/ISR và trang nào Dynamic.
3. Tạo 5 Cache Rules theo đúng thứ tự: `/_next/static/*` -> `/_next/image` (kèm `Vary: Accept`) -> trang HTML công khai (`bypass_by_default`) -> Bypass RSC/Prefetch/Server Actions -> Bypass API/Auth/Draft Mode ở dưới cùng.
4. Chạy đủ 5 lệnh `curl -sI` kiểm tra `HIT`, `BYPASS` và thử tấn công giả lập bằng `RSC: 1` trước khi coi là xong.

Nguồn mình đối chiếu: [Using a CDN with Next.js](https://nextjs.org/docs/app/guides/cdn-caching), [Cache Rules settings](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/), [Order and priority](https://developers.cloudflare.com/cache/how-to/cache-rules/order/), [Default Cache Behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) và [Vary trên Cloudflare](https://developers.cloudflare.com/cache/concepts/vary/).
