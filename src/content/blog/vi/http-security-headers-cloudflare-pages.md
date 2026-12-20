---
title: "Cấu hình HTTP security headers trên Cloudflare Pages từ file _headers thật"
seoTitle: "HTTP Security Headers trên Cloudflare Pages: cấu hình thật"
description: "Phân tích từng dòng trong public/_headers đang chạy trên blog tĩnh Astro + Cloudflare Pages: HSTS, X-Robots-Tag cho JSON và PDF, lý do chủ động bỏ qua CSP cùng X-Frame-Options, cách kiểm tra bằng curl -I và lộ trình dùng CSP hash."
pubDate: 2026-12-20T11:30:00+07:00
category: web-platform
tags: [web-platform, http, security-headers, cloudflare-pages, csp, astro]
draft: false
---

:::tldr
- **File `public/_headers` của site này rất ngắn:** chỉ khai báo `Strict-Transport-Security` cho `/*` và `X-Robots-Tag: noindex` cho vài đường dẫn không phải HTML.
- **Không lặp lại header mà Cloudflare zone đã gắn:** `X-Content-Type-Options` và `Referrer-Policy` đã có sẵn ở tầng zone nên không cần viết thêm trong `_headers`.
- **`X-Robots-Tag: noindex` bù chỗ cho `<meta name="robots">`:** file JSON và PDF không có thẻ `<head>`, nên phải chặn index bằng HTTP response header.
- **Chủ động không bật `Content-Security-Policy` và `X-Frame-Options`:** blog này là static site không có đăng nhập hay form nhập liệu, đồng thời Astro đang inline CSS và script nhỏ để giữ tốc độ tải. Đánh đổi này chỉ hợp với site tĩnh công khai, tuyệt đối không áp dụng cho app có authentication hoặc dữ liệu nhạy cảm.
- **Kiểm chứng sau khi deploy:** dùng `curl -I` (hoặc `curl -sI`) để soi đúng header trả về từ edge trên cả trang HTML lẫn file JSON, PDF.
:::

Khi deploy một static site bằng Astro lên Cloudflare Pages, nhiều người hay copy nguyên một block security headers dài cả chục dòng từ bài hướng dẫn nào đó rồi dán vào `public/_headers`. Làm vậy dễ gặp hai chuyện: hoặc khai báo thừa những header Cloudflare đã gắn sẵn, hoặc bật cứng một chính sách khiến inline CSS và script của chính mình gãy lúc lên production.

Mình muốn ghi lại đúng cấu hình `public/_headers` đang chạy trên chính blog này, lý do giữ lại từng dòng, lý do bỏ qua vài header quen thuộc, và cách kiểm tra lại bằng `curl` sau khi deploy.

## Toàn bộ file `public/_headers` đang chạy

Cloudflare Pages tự động đọc file `_headers` nằm ở thư mục output (với Astro là đặt trong `public/_headers`, khi build sẽ được copy thẳng sang `dist/_headers`). Đây là toàn bộ 20 dòng hiện tại của site này:

```text
# Security headers for every response (Cloudflare Pages).
# X-Content-Type-Options and Referrer-Policy are already added by the Cloudflare zone, so they are not repeated here.
# No Content-Security-Policy and no X-Frame-Options: static site with no user input or logins, and pages may be embedded in iframes.
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains

# The search index feeds the search page; keep the raw JSON out of search results.
/search/index.json
  X-Robots-Tag: noindex
/en/search/index.json
  X-Robots-Tag: noindex

# The CV PDF lives at a stable URL for sharing, but stays out of search results.
/cv/*
  X-Robots-Tag: noindex

# Page versions read by the next deploy to find changed URLs (scripts/indexnow.mjs).
/indexnow.json
  X-Robots-Tag: noindex
```

Nhìn qua có vẻ hơi "trống" nếu so với checklist bảo mật phổ biến. Thực ra mỗi dòng (và cả những dòng cố tình vắng mặt) đều có lý do cụ thể.

## `Strict-Transport-Security` trên `/*` và phần việc của Cloudflare zone

Dòng duy nhất áp cho mọi đường dẫn `/*` trong `public/_headers` là:

```http
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

Header này (HSTS) báo với trình duyệt rằng trong 1 năm (`31536000` giây), mọi request tới domain này và các subdomain (`includeSubDomains`) đều phải đi qua HTTPS. Trình duyệt sẽ tự nâng cấp `http://` lên `https://` ngay từ phía client, tránh một round-trip redirect thừa và giảm rủi ro downgrade attack khi người dùng vào mạng Wi-Fi công cộng.

Mình chưa thêm cờ `preload` vì một khi đã đưa domain vào HSTS preload list của trình duyệt, việc gỡ ra rất chậm nếu sau này có subdomain nội bộ chưa sẵn sàng HTTPS. `max-age=31536000; includeSubDomains` đủ chặt cho blog cá nhân mà vẫn linh hoạt.

Còn `X-Content-Type-Options: nosniff` (chặn MIME sniffing) và `Referrer-Policy` thì sao? Trong `public/_headers` dòng 2 có ghi chú rõ: cả hai header này đã được tầng Cloudflare zone gắn sẵn ở cấp domain (thông qua cấu hình Managed Transforms / Security Headers của zone). Nếu bạn viết thêm trong `_headers`, Cloudflare Pages sẽ gửi kèm giá trị đó và dễ tạo ra header trùng lặp hoặc lệch chính sách giữa dashboard và repo. Nguyên tắc gọn nhất là mỗi header chỉ có một nguồn cấu hình duy nhất.

## Dùng `X-Robots-Tag: noindex` cho tài nguyên không phải HTML

Với trang HTML thông thường, kiểm soát lập chỉ mục (indexing) khá dễ. Trong `src/layouts/Layout.astro`, dòng 97 đã render sẵn thẻ meta:

```html
<meta name="robots" content={noindex ? "noindex, follow" : "index, follow, max-image-preview:large"} />
```

Trang 404, trang tìm kiếm nội bộ hay trang category ít bài chỉ cần truyền `noindex={true}` vào `Layout.astro` là đủ.

Vấn đề nằm ở các file không phải HTML. File JSON hay PDF không có thẻ `<head>` để nhét `<meta name="robots">`. Trên site này có ba nhóm tài nguyên dạng đó cần phục vụ công khai nhưng mình không muốn xuất hiện trên Google:

- `/search/index.json` và `/en/search/index.json`: dữ liệu JSON phục vụ trang tìm kiếm client-side. Trình duyệt cần fetch được chúng, nhưng hiện file JSON thô trên kết quả tìm kiếm thì rất vô nghĩa.
- `/cv/*`: file CV dạng PDF đặt ở một URL cố định để gửi trực tiếp cho nhà tuyển dụng hoặc chia sẻ link, tránh bị công cụ tìm kiếm index tràn lan.
- `/indexnow.json`: file ghi nhận phiên bản từng trang mà `scripts/indexnow.mjs` sinh ra lúc build để lần deploy tiếp theo biết URL nào thay đổi và gửi lên IndexNow.

HTTP header `X-Robots-Tag: noindex` giải quyết đúng chỗ này. Bot tìm kiếm (Googlebot, Bingbot) đọc header ngay khi nhận phản hồi HTTP cho bất kỳ content-type nào, từ `application/json` tới `application/pdf`.

Một điểm hay bị nhầm: đừng dùng `robots.txt` để `Disallow` nếu bạn thực sự muốn bỏ index một URL đã từng được crawl. Khi bị chặn bởi `robots.txt`, bot không tải file đó nữa nên cũng không đọc được `X-Robots-Tag: noindex`, và URL vẫn có thể nằm lại trong kết quả tìm kiếm dưới dạng link không có mô tả. Cho phép crawl nhưng trả về `X-Robots-Tag: noindex` mới là cách dứt điểm.

## Vì sao mình chủ động không bật `Content-Security-Policy` và `X-Frame-Options`

Đây là phần đáng cân nhắc nhất, và cũng là chỗ dễ bị hiểu nhầm nếu đọc lướt.

Mình cần nói rõ phạm vi trước: **đánh đổi này chỉ áp dụng cho static site thuần nội dung công khai, không có đăng nhập, không có session cookie, không có form nhập liệu hay dữ liệu cá nhân của người dùng.** Nếu bạn đang làm SaaS, dashboard quản trị, web thương mại điện tử hay bất kỳ ứng dụng nào có xác thực người dùng (authentication) và dữ liệu nhạy cảm, bạn vẫn cần `Content-Security-Policy` chặt và chính sách chống clickjacking (`frame-ancestors` trong CSP hoặc `X-Frame-Options`).

Trên blog tĩnh này, chuyện gì xảy ra nếu bật một `Content-Security-Policy` nghiêm ngặt kiểu `script-src 'self'; style-src 'self'`?

Thứ nhất, trong `astro.config.mjs` (dòng 114–116), mình đang bật inline toàn bộ stylesheet để loại bỏ một request CSS chặn render:

```js
build: {
  inlineStylesheets: 'always',
},
```

Thứ hai, cũng trong `astro.config.mjs` (dòng 155–159), Vite được cấu hình để inline các file JS nhỏ (từ 8 KB trở xuống như router cho view transitions, script ở hero hay command palette) thẳng vào HTML, tránh tranh băng thông với ảnh LCP trên mạng di động chậm:

```js
vite: {
  build: {
    assetsInlineLimit: (filePath, content) =>
      filePath.endsWith('.js') ? content.length <= 8 * 1024 : undefined,
  },
},
```

Thứ ba, trong `src/layouts/Layout.astro` (dòng 155–189), có một đoạn `<script is:inline>` chạy ngay trong `<head>` để áp theme sáng/tối và chế độ đọc (`tldr`, `normal`, `advanced`) trước khi trình duyệt vẽ khung hình đầu tiên, tránh hiện tượng chớp màu trắng (FOUC) khi tải trang hoặc chuyển trang qua `astro:before-swap`.

Cả ba lựa chọn trên đều phục vụ trực tiếp cho tốc độ tải và trải nghiệm đọc. Nếu bật CSP chặn inline, bạn rơi vào một trong hai đường:

1. Thêm `'unsafe-inline'` vào `script-src` và `style-src` cho đỡ vỡ trang. Cách này gần như làm mất ý nghĩa cốt lõi của CSP chống XSS, chỉ để cho đẹp điểm công cụ quét header.
2. Tách toàn bộ CSS và JS ra file rời hoặc tự tính SHA-256 hash cho từng khối inline trên mọi trang sau mỗi lần build. Với một site tĩnh hơn một trăm trang HTML có inline script khác nhau theo từng component, độ phức tạp vận hành tăng lên rõ rệt trong khi bề mặt tấn công XSS trên trang tĩnh không có input người dùng lại rất nhỏ.

Về `X-Frame-Options`, mục đích chính của nó là chống clickjacking, nơi kẻ tấn công nhúng trang của bạn vào một `<iframe>` ẩn để lừa người dùng bấm nút chuyển tiền, đổi mật khẩu hoặc cấp quyền. Blog tĩnh không có trạng thái đăng nhập hay hành động nhạy cảm nào để bị lừa bấm. Ngược lại, đôi khi người đọc hoặc công cụ tổng hợp muốn nhúng bài viết vào iframe preview, nên `public/_headers` ghi rõ là cho phép embed.

Khi nào thì đánh đổi này không còn hợp lý nữa? Ngay lúc site thêm một trong các thứ sau: hệ thống bình luận lưu tài khoản, nút đăng nhập (OAuth, passkey, session cookie), trang thanh toán hoặc form gửi dữ liệu nhạy cảm. Khi đó chi phí duy trì CSP hoàn toàn xứng đáng.

:::advanced
### Thiết kế CSP dùng SHA-256 hash khi site cần siết chặt hơn

Giả sử sau này bạn thêm tính năng tương tác cần bật `Content-Security-Policy` mà vẫn giữ kiến trúc static trên Cloudflare Pages (không có server render theo từng request để sinh `nonce`). Giải pháp chuẩn là **hash-based CSP** dùng SHA-256.

Cách trình duyệt xác thực hash hoạt động đơn giản: với mỗi thẻ `<script>` hoặc `<style>` inline trong HTML, trình duyệt băm đúng chuỗi byte nằm giữa thẻ mở và thẻ đóng bằng SHA-256, mã hóa Base64 rồi so với danh sách `'sha256-...'` trong header `Content-Security-Policy`. Nếu khớp, trình duyệt cho chạy mà không cần `'unsafe-inline'`.

Bạn có thể thử tính hash cho đúng đoạn `<script is:inline>` trong `Layout.astro` bằng Node.js sau khi chạy `astro build`:

```js
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const html = readFileSync("dist/index.html", "utf8");
const scriptPattern = /<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g;

for (const match of html.matchAll(scriptPattern)) {
  const hash = createHash("sha256").update(match[1], "utf8").digest("base64");
  console.log(`'sha256-${hash}'`);
}
```

Vài điểm cần lưu ý khi đưa vào pipeline thật trên Astro + Cloudflare Pages:

- **Tự động hóa ở hook `astro:build:done`:** mỗi lần bạn sửa dù chỉ một dấu cách trong `<script is:inline>` hoặc đổi CSS khi `inlineStylesheets: 'always'` đang bật, hash sẽ đổi. Đừng copy hash bằng tay; hãy viết một Astro integration nhỏ đọc toàn bộ file `.html` trong `dist/`, gom hash theo từng route (hoặc gom chung nếu số lượng ít) và ghi ra `dist/_headers`.
- **Cẩn thận giới hạn của `public/_headers` trên Cloudflare Pages:** Cloudflare Pages giới hạn tối đa 100 rule trong file `_headers` và mỗi dòng header tối đa 2.000 ký tự. Nếu mỗi trang có một bộ inline style và script khác nhau do `assetsInlineLimit`, danh sách `'sha256-...'` cho toàn site rất dễ vượt ngưỡng 2.000 ký tự. Lúc đó bạn cần tắt `assetsInlineLimit` cho `.js`, giữ inline duy nhất script chống FOUC dùng chung toàn site để chỉ phải quản lý 1–2 hash cố định.
- **Triển khai theo chế độ report-only trước:** luôn bắt đầu bằng header `Content-Security-Policy-Report-Only` để kiểm tra log vi phạm trên trình duyệt thật (bao gồm cả Partytown worker `/~partytown/` nếu có analytics) trước khi đổi sang `Content-Security-Policy` thực thi cứng:

```http
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'sha256-<hash-cua-layout-script>'; style-src 'self' 'sha256-<hash-cua-style>'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

- **Khi nào chuyển sang `nonce`?** Nếu site bắt đầu dùng Cloudflare Pages Functions hoặc Workers để xử lý HTML động theo từng request (ví dụ gắn trạng thái đăng nhập), `nonce` sinh ngẫu nhiên mỗi request (`'nonce-<random>'`) cùng `'strict-dynamic'` sẽ dễ bảo trì hơn nhiều so với việc tính trước hàng loạt hash tĩnh lúc build.
:::

## Kiểm tra HTTP response headers thực tế bằng `curl -I`

Viết `public/_headers` xong và chạy `astro build` mới chỉ xác nhận file được copy vào `dist/_headers`. Để chắc chắn Cloudflare Pages đã áp dụng đúng rule trên edge và không xung đột với header từ Cloudflare zone, hãy kiểm tra trực tiếp bằng `curl -I` sau khi deploy.

Kiểm tra một trang HTML thông thường:

```bash
curl -sI https://buikhuongduy.com/ | grep -iE '^(http/|strict-transport-security|x-content-type-options|referrer-policy|content-security-policy|x-frame-options|x-robots-tag)'
```

Kết quả mong đợi cho thấy `strict-transport-security` đến từ `public/_headers`, còn `x-content-type-options` và `referrer-policy` đến từ tầng Cloudflare zone:

```http
HTTP/2 200
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
referrer-policy: strict-origin-when-cross-origin
```

Tiếp theo, kiểm tra các đường dẫn không phải HTML xem `X-Robots-Tag: noindex` đã thực sự xuất hiện chưa:

```bash
curl -sI https://buikhuongduy.com/search/index.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
curl -sI https://buikhuongduy.com/en/search/index.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
curl -sI https://buikhuongduy.com/indexnow.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
```

Trên mỗi endpoint JSON này, bạn phải thấy cả `strict-transport-security` (kế thừa từ rule `/*`) lẫn `x-robots-tag: noindex` (từ rule riêng của đường dẫn đó). Nếu bạn có file trong `/cv/`, chạy thêm một lệnh `curl -sI` tới đúng URL file PDF để xác nhận wildcard `/cv/*` hoạt động đúng.

Một mẹo nhỏ khi test trên preview deploy (`*.pages.dev`): domain preview đôi khi không đi qua cùng cấu hình zone của custom domain chính. Hãy luôn chạy lại `curl -sI` trên domain production thật sau khi merge để thấy đủ bộ header mà người dùng cuối thực sự nhận được.

## Tóm gọn cách mình nghĩ về `_headers`

Một file `_headers` tốt thường ngắn và giải thích được từng dòng. Khai báo những gì nền tảng chưa làm giúp bạn (`Strict-Transport-Security`, `X-Robots-Tag` cho JSON và PDF), tránh lặp lại những gì Cloudflare zone đã gắn (`X-Content-Type-Options`, `Referrer-Policy`), và ghi rõ lý do bằng comment ngay trong file nếu bạn chủ động đánh đổi một header nào đó như `Content-Security-Policy` hay `X-Frame-Options`. Sáu tháng sau quay lại đọc, chính bạn sẽ cảm ơn mấy dòng comment đó.
