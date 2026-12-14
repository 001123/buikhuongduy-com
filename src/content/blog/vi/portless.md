---
title: "Portless: bỏ hẳn số port ở local, ưu nhược điểm và lý do nên dùng"
seoTitle: "Portless: bỏ localhost:3000, ưu nhược điểm và khi nào nên dùng"
description: "Portless của Vercel Labs thay localhost:3000 bằng URL dạng https://myapp.localhost qua reverse proxy local hỗ trợ HTTPS và HTTP/2. Phân tích cách hoạt động, lý do nên dùng, ưu điểm và các giới hạn thực tế trước khi đưa vào dự án."
pubDate: 2026-12-14T12:30:00+07:00
category: devops
tags: [portless, dev-tools, localhost, https, proxy, git-worktree, ai-agents]
---

:::tldr
- **[Portless](https://portless.sh/)** (Vercel Labs, giấy phép Apache-2.0) thay `localhost:3000` bằng URL có tên cố định như `https://myapp.localhost`.
- Bên dưới là một reverse proxy local chạy **HTTPS + HTTP/2 trên port 443**. Mỗi app được cấp tự động một port trống trong dải `4000–4999` và nhận request theo hostname.
- Giải quyết triệt để vài chuyện rất hay bực khi làm local: đụng port `EADDRINUSE`, cookie tràn qua lại giữa các app cùng `localhost`, chạy nhiều Git worktree song song, và chuyện AI coding agent đoán nhầm port.
- Hỗ trợ monorepo, Turborepo, Docker Compose (`portless compose up`), custom TLD cho OAuth (`--tld dev.example.com`), chia sẻ nhanh qua Tailscale/ngrok/Cloudflare và có sẵn MCP server (`portless mcp`).
- Điểm cần cân nhắc: đang ở **pre-1.0** (`0.19.x`), bắt buộc **Node.js 24+**, lần đầu cần quyền admin/`sudo` để cài local CA, và thêm một lớp proxy khi debug lỗi kết nối hay HMR.
:::

Ai làm web đủ lâu chắc cũng quen cảnh này: mở hai repo cùng lúc, repo thứ hai bật lên là văng `EADDRINUSE` trên port 3000 rồi âm thầm nhảy sang 3001. Hôm sau tắt cái cũ, mở cái mới, bấm F5 ở tab trình duyệt đang mở sẵn thì thấy nguyên giao diện của một dự án khác.

Tệ hơn là cookie. Cookie set cho `localhost` dùng chung cho mọi port trên cùng máy, nên đăng nhập app này rất dễ làm văng session app kia. Tới lúc chạy thêm 2–3 Git worktree hay cho AI coding agent tự mở trình duyệt kiểm tra giao diện, chuyện nhớ "cái nào đang ở port 3002, cái nào ở 5174" bắt đầu tốn thời gian một cách vô nghĩa.

[Portless](https://portless.sh/) của Vercel Labs ra đời để xử lý đúng mớ lộn xộn đó.

## Portless chạy thế nào

Ý tưởng rất gọn: thay vì truy cập thẳng vào số port của từng dev server, bạn đi qua một reverse proxy chạy nền trên máy. Proxy lắng nghe ở port `443` (HTTPS + HTTP/2 mặc định) và định tuyến theo tên miền `.localhost`.

```mermaid
flowchart LR
  B["Trình duyệt<br/>https://myapp.localhost"] --> P["Portless proxy<br/>port 443 (HTTPS + HTTP/2)"]
  B2["Trình duyệt<br/>https://api.myapp.localhost"] --> P
  P --> A1["Next.js / Vite<br/>127.0.0.1:4128"]
  P --> A2["API server<br/>127.0.0.1:4603"]
```

Các trình duyệt hiện đại tự phân giải mọi tên miền `*.localhost` về `127.0.0.1` (hoặc `::1`), nên bình thường bạn khỏi cần đụng vào file `/etc/hosts`.

Cài global và chạy thử chỉ mất hai lệnh:

```bash
npm install -g portless
portless
```

Lệnh `portless` trần sẽ đọc script `"dev"` trong `package.json`, tự suy ra tên app (từ `package.json`, git root hoặc tên thư mục), bật proxy nếu chưa chạy, cấp một port ngẫu nhiên trong khoảng `4000–4999`, rồi in ra URL kiểu `https://myapp.localhost`.

Nếu muốn đặt tên riêng hoặc đưa vào `package.json`:

```diff
- "dev": "next dev"                  # http://localhost:3000
+ "dev": "portless run next dev"     # https://myapp.localhost
```

Phần lớn framework như Next.js hay Nuxt tự đọc biến môi trường `PORT`. Với những công cụ hay bỏ qua `PORT` như Vite, Astro, Angular, Expo, React Router hay Wrangler, Portless tự tiêm thêm cờ `--port` và `--host` (riêng Wrangler là `--ip` và `--inspector-port 0` để tránh đụng port debug `9229`).

Vài lệnh hay dùng hằng ngày:

```bash
portless myapp next dev          # Tự chọn hostname: https://myapp.localhost
portless api.myapp pnpm start    # Dùng subdomain cho từng service
portless alias backend 8080      # Gắn tên miền cho server đã chạy sẵn ở port 8080
portless list                    # Xem toàn bộ route đang chạy
portless doctor                  # Kiểm tra CA, proxy, DNS khi có lỗi
```

Ngoài ra, mở `https://portless.localhost` trên trình duyệt sẽ hiện luôn một dashboard liệt kê các app đang bật.

## Tại sao nên dùng Portless

Nếu bạn chỉ bật một app duy nhất ở `localhost:3000` cả tuần, Portless nhìn có vẻ hơi thừa. Giá trị thật của nó lộ ra khi môi trường local bắt đầu có từ hai thứ chạy song song trở lên.

### Hết đụng port và bấm nhầm tab

Khi app luôn nằm ở `https://shop.localhost` và `https://admin.localhost`, bookmark, file `.env`, lịch sử trình duyệt và link gửi đồng nghiệp đều giữ nguyên một địa chỉ. Đổi thứ tự bật server cũng chẳng còn chuyện tab cũ tự dưng tải nhầm app khác.

### Cookie và `localStorage` tách sạch theo từng app

Đây là lý do thực tế nhất với dân làm web. Theo chuẩn trình duyệt, cookie gắn với hostname và bỏ qua số port, nên `localhost:3000` và `localhost:3001` dùng chung một kho cookie. Đăng nhập hai app có chung tên cookie kiểu `session_id` là đè nhau ngay.

Chuyển sang `app-a.localhost` và `app-b.localhost`, mỗi app có scope cookie và `localStorage` riêng. Lịch sử gợi ý trên thanh địa chỉ trình duyệt cũng gọn gàng theo từng dự án.

### Chạy nhiều Git worktree song song

Ngày nay nhiều dev (và cả các công cụ chạy agent song song) dùng `git worktree` để checkout cùng lúc vài nhánh khác nhau. Bình thường, mở nhánh thứ hai là phải đổi port tay hoặc chịu cảnh nhảy port lung tung.

Với `portless run`, Portless tự nhận diện linked worktree và gắn tên nhánh lên trước hostname:

```bash
# Main worktree
portless run next dev   # -> https://myapp.localhost

# Worktree đang ở nhánh "fix-ui"
portless run next dev   # -> https://fix-ui.myapp.localhost
```

Nếu bạn hay đổi nhánh trong cùng một thư mục worktree và muốn URL đứng yên, đổi `worktree.prefix` sang `"directory"` trong `portless.json` là xong.

### HTTPS và HTTP/2 mặc định ngay ở local

Nhiều thứ trên web hành xử khác hẳn giữa HTTP và HTTPS: cookie cờ `Secure`, `SameSite=None`, WebCrypto, Service Worker hay các API cần secure context. Tự dựng `mkcert` rồi gắn vào từng framework cũng được, nhưng mỗi dự án lại phải cấu hình một kiểu.

Portless bật HTTPS + HTTP/2 sẵn. Một điểm cộng ít người để ý: trình duyệt giới hạn HTTP/1.1 ở mức **6 kết nối đồng thời trên mỗi host**, dễ làm nghẽn các dev server phục vụ hàng trăm module rời như Vite. Đi qua HTTP/2, toàn bộ request được ghép kênh trên một kết nối duy nhất nên trang dev tải nhanh hơn rõ rệt. WebSocket cho HMR cũng chạy qua cả HTTP/1.1 `Upgrade` lẫn HTTP/2 extended `CONNECT` (RFC 8441).

### Hợp với quy trình dùng AI coding agent

Khi nhờ coding agent tự chạy dev server rồi mở trình duyệt kiểm tra UI hoặc gọi API, lỗi vặt hay gặp nhất là agent đoán bừa `localhost:3000` trong khi server thật đang chạy ở `3001`.

Portless biến URL thành thứ cố định để agent tra được thay vì đoán. Kèm theo đó là hai món dựng sẵn cho agent:

- Skill hướng dẫn cách bật server và lấy URL: `npx skills add vercel-labs/portless`.
- MCP server tích hợp (`portless mcp`) để agent tự liệt kê route, tra URL và chờ app khởi động xong.

```json
{
  "mcpServers": {
    "portless": { "command": "portless", "args": ["mcp"] }
  }
}
```

## Ưu điểm nổi bật (Pros)

Bên cạnh mấy lý do chính ở trên, Portless (tính tới bản `0.19.1`) xử lý khá gọn những tình huống thực tế mà các tool proxy local trước đây hay để người dùng tự xoay xở.

Trước hết, bạn có thể dùng một mình mà không ảnh hưởng tới cả đội. Giữ nguyên `"dev": "next dev"` trong `package.json`: ai thích thì gõ `portless`, ai chưa cài vẫn chạy `npm run dev` bình thường. Khi đã gắn `portless run` vào script mà muốn bỏ qua tạm thời, đặt `PORTLESS=0` là chạy thẳng.

Với monorepo và Turborepo, đứng ở thư mục gốc gõ `portless` là nó tự đọc `pnpm-workspace.yaml` hoặc `"workspaces"` để bật mọi package có script `dev`. Mỗi app được tiêm sẵn biến `PORTLESS_URL_<APP>` (như `PORTLESS_URL_API_MYREPO`) để các service gọi nhau mà khỏi hardcode port. Tên biến giữ nguyên ngay cả khi bạn chạy trong Git worktree.

Portless cũng làm việc tốt với các stack ngoài Node:

- `portless compose up` gán `https://<service>.<project>.localhost` cho các HTTP service trong Docker Compose, đồng thời giữ nguyên port database và cache (`5432`, `3306`, `6379`, `27017`) để connection string cũ không bị gãy.
- Với Laravel, Go hay Phoenix, bạn có thể đổi tên biến bằng `--port-var` / `--host-var` hoặc dùng placeholder `{PORT}` và `{HOST}`.
- Nếu gặp OAuth provider khó tính như Google hay Apple (chặn redirect URI kiểu `.localhost` và `.test`), chạy `portless proxy start --tld dev.example.com` sẽ cho URL `https://myapp.dev.example.com` khớp cấu trúc domain thật.
- Muốn gửi bản local cho đồng nghiệp hoặc mở trên điện thoại, Portless tích hợp sẵn cờ `--tailscale`, `--funnel`, `--ngrok`, `--netbird`, `--cloudflare` (quick tunnel không cần tài khoản) và chế độ `--lan` kèm `portless trust --device` in mã QR để cài CA lên máy di động.

Một chi tiết nhỏ nhưng đáng khen: khi inject `NODE_EXTRA_CA_CERTS` cho tiến trình con, Portless gộp CA của nó vào bundle CA sẵn có thay vì ghi đè, nên môi trường công ty có proxy riêng vẫn chạy ổn.

## Nhược điểm và giới hạn cần biết (Cons)

Portless gọn thật, nhưng đừng mong nó miễn phí hoàn toàn về độ phức tạp. Đây là những chỗ dễ vướng khi dùng hằng ngày.

### Chưa chạm bản 1.0

Ở bản `0.19.x`, chính tài liệu của Portless cũng cảnh báo thẳng: định dạng thư mục state (`~/.portless`) có thể đổi giữa các lần nâng cấp và đòi chạy lại `portless trust`. Nếu dùng chung cả team, nên ghim phiên bản trong `devDependencies` (`npm install -D portless`) thay vì mỗi người một bản global.

### Đòi Node.js 24 trở lên

Đây là rào cản trực tiếp nhất. Portless yêu cầu `node >= 24` (hoặc Bun `1.4.4+` nếu chạy HTTPS proxy bằng Bun). Máy hoặc dự án đang kẹt ở Node 20 hay 22 vì native addon cũ sẽ phải quản lý thêm phiên bản Node riêng mới dùng được.

### Lần đầu cài CA và xin quyền admin/`sudo`

Để nghe trên port `443` và tránh cảnh báo chứng chỉ trên trình duyệt, Portless cần tạo local CA rồi nạp vào trust store hệ điều hành (tự gọi `sudo` trên macOS/Linux, dùng `certutil` trên Windows).

Một vài môi trường đòi thêm bước phụ:

- Linux chạy Chrome/Chromium cần gói NSS `certutil` (`libnss3-tools` trên Debian/Ubuntu, `nss-tools` trên Fedora) để cập nhật `~/.pki/nssdb`, sau đó phải khởi động lại trình duyệt.
- NixOS thiếu `update-ca-certificates`, nên phải khai báo `ca.pem` qua `security.pki.certificateFiles` hoặc tắt TLS bằng `--no-tls`.
- WebView nhúng trên macOS (`WKWebView`) hay phiên SSH từ xa thường từ chối hoặc không thấy local CA, phải dùng `--no-tls` hoặc tự copy `ca.pem` về máy local.

### Thêm một tầng proxy khi debug

Traffic giờ đi qua `Trình duyệt -> Portless proxy -> Dev server`. Khi gặp lỗi, bạn phải phân biệt lỗi của app với lỗi của proxy (Portless gắn header `X-Portless: 1` và trả các mã như `502 Bad Gateway`, `504 Gateway Timeout`, `508 Loop Detected`).

Vài lỗi dễ gặp trong thực tế:

- Dev server frontend (Vite, webpack) proxy `/api` sang một app Portless khác mà quên `changeOrigin: true` sẽ gây vòng lặp `Host` header và nhận ngay `508 Loop Detected`.
- Một số công cụ dùng Vite (như Storybook) có thể nối socket HMR thẳng vào port app thay vì qua proxy, cần chỉnh `server.hmr` (hoặc `server.ws` từ Vite 8.1+) theo `PORTLESS_URL`.
- Tiến trình Node chạy **bên ngoài** Portless (ví dụ mở tab terminal khác chạy `pnpm vitest` gọi `fetch` tới `https://api.localhost`) sẽ không tin local CA nếu bạn chưa nạp `eval "$(portless env)"`.

### Giới hạn trên Windows và với script bọc shell

Trên Windows, Portless chạy lệnh bọc qua `cmd.exe`, nên viết `$PORT` thẳng trong script sẽ bị giữ nguyên chữ chứ không bung thành số. Cách gọn nhất là dùng placeholder `{PORT}` (ví dụ `portless run storybook dev -p {PORT}`), hoặc bật server tay rồi map bằng `portless alias`.

Ngoài ra, Portless chỉ tự tiêm cờ `--port` khi lệnh bắt đầu trực tiếp bằng framework (hoặc qua `npx`/`pnpm`/`bun`). Script có `&&`, `;`, biến môi trường đứng đầu như `NODE_ENV=development vite`, hay bọc trong `sh -c '...'` sẽ bị bỏ qua bước tự tiêm cờ và bạn phải tự truyền port.

### Phải cập nhật lại Origin ở các dịch vụ ngoài

Đổi từ `http://localhost:3000` sang `https://myapp.localhost` làm thay đổi hoàn toàn `Origin`. CORS allowlist ở backend, webhook local và OAuth callback URL trên dashboard bên thứ ba đều cần cập nhật cho khớp.

:::advanced
### Ba lỗi hay vướng nhất và cách gỡ nhanh

**1. Vite proxy bị `508 Loop Detected` khi gọi sang app Portless khác**

Thêm `changeOrigin: true` để Vite viết lại header `Host` thay vì giữ nguyên hostname của frontend:

```ts
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: "https://api.myapp.localhost",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
```

**2. Chạy test runner bên ngoài Portless bị lỗi TLS self-signed**

Nạp biến `NODE_EXTRA_CA_CERTS` (và lấy luôn URL service nếu cần) trước khi chạy test:

```bash
eval "$(portless env API_URL=api)"
pnpm vitest
```

**3. Vite hoặc Storybook bị đứt HMR qua HTTPS**

Đọc `PORTLESS_URL` do Portless truyền xuống để ép client WebSocket đi đúng port proxy (`server.ws` trên Vite 8.1+, `server.hmr` trên các bản cũ hơn):

```ts
const url = process.env.PORTLESS_URL;
const proxy = url ? new URL(url) : undefined;
const secure = proxy?.protocol === "https:";

export default defineConfig({
  server: {
    hmr: proxy
      ? {
          protocol: secure ? "wss" : "ws",
          clientPort: Number(proxy.port) || (secure ? 443 : 80),
        }
      : undefined,
  },
});
```
:::

## Nên dùng khi nào

Bảng tóm gọn theo đúng hoàn cảnh làm việc hằng ngày:

| Tình huống | Có đáng dùng Portless? |
| --- | --- |
| Monorepo nhiều app (web, admin, docs, api) | **Rất nên.** Khỏi đụng port, có sẵn `PORTLESS_URL_<APP>` giữa các service. |
| Hay mở nhiều Git worktree hoặc chạy nhiều coding agent song song | **Rất nên.** Mỗi worktree tự có subdomain riêng, agent không đoán sai port. |
| Làm nhiều dự án cùng lúc có login/cookie | **Nên.** Tách sạch cookie và `localStorage`, bật sẵn HTTPS. |
| Dự án Docker Compose cần chạy nhiều stack trùng port 8080 | **Nên.** `portless compose up` tách tên miền từng project, giữ nguyên port DB. |
| Chỉ làm một app nhỏ ở port 3000, máy đang dùng Node 20 | **Chưa cần.** Đổi Node và cài thêm lớp proxy lúc này tốn công hơn lợi ích. |
| Máy công ty khóa chặt quyền admin, không được thêm root CA | **Cân nhắc `--no-tls` hoặc bỏ qua.** Tắt TLS mất đi HTTP/2 và HTTPS local, giảm phân nửa cái hay của tool. |

## Kết

Portless giải một bài toán nhỏ nhưng lặp lại mỗi ngày của lập trình viên web. Cái hay nằm ở chỗ nó giữ mọi thứ đủ nhẹ: không bắt viết file cấu hình nginx hay Caddy, không ép cả đội phải đổi quy trình, và lo sẵn mấy chuyện hay gặp bây giờ như Git worktree, HTTPS/HTTP2 local, Docker Compose hay AI agent.

Với mình, chỉ riêng việc tách sạch cookie giữa các dự án và mở nhiều worktree mà không phải tự nhớ port đã đủ lý do để cài global trên máy. Nếu máy đã có Node 24+, cứ thử `npm install -g portless` rồi gõ `portless` trong một dự án bất kỳ. Không hợp thì gỡ ra cũng chẳng để lại dấu vết gì trong repo.

Trang chủ: [portless.sh](https://portless.sh/) · Tài liệu: [portless.sh/why](https://portless.sh/why) · Mã nguồn: [github.com/vercel-labs/portless](https://github.com/vercel-labs/portless)
