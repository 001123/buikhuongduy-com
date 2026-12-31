---
title: "Nhìn lại năm 2026 qua GitHub: 2.159 contributions, 113 ngày liên tiếp và 60 bài blog"
seoTitle: "Nhìn lại năm 2026 qua GitHub: 2.159 contributions"
description: "Tổng kết năm 2026 từ dữ liệu GitHub của mình: lab-ipxe-os đạt 54 stars, dựng KD Labs với KD Code, Simple OTP, KD Learn, và 60 bài blog song ngữ."
pubDate: 2026-12-31T15:00:00+07:00
tags: [recap, github, open-source, ai, devops]
---

:::tldr
- **2.159 contributions** trên GitHub tính tới 30/12/2026: **1.112 commit** ở 27 repo public, **152 PR**, **29 repo mới** (20 repo tự viết, 9 fork) và **792 đóng góp** ở các repo private.
- Biểu đồ gần như trống trơn từ tháng 1 tới tháng 7, rồi bật hẳn từ tháng 8 và giữ **streak 113 ngày liên tiếp** (09/09–30/12). Tháng 10 cao điểm nhất với **1.058 contributions**.
- Bốn mảng chính của nửa cuối năm: chuỗi lab bare-metal/GitOps với [`lab-ipxe-os`](https://github.com/001123/lab-ipxe-os) (54 stars), mở [KD Labs](https://github.com/kd-labs-io) (`KD Code`, `Simple OTP`, `KD Learn`), làm lại trang này và viết **60 bài blog song ngữ**.
- Ngôn ngữ chiếm phần lớn vẫn là **TypeScript** (655 commit), kế đến là **Astro** (225) và **Shell** (117).
:::

Hôm nay là ngày cuối cùng của năm 2026. Thay vì ngồi nhớ lại bằng cảm tính xem cả năm mình đã làm được gì, mình kéo thẳng dữ liệu từ [GitHub `001123`](https://github.com/001123) ra xem thử.

Biểu đồ contribution của mình năm nay chia đôi rất rõ. Sáu tháng đầu năm trống gần như hoàn toàn trên GitHub cá nhân. Từ tháng 8 bắt đầu có lại vài commit thử nghiệm homelab, và từ ngày 09/09 trở đi thì gần như không nghỉ ngày nào tới tận 30/12.

## Nhìn qua các con số

Tính từ 01/01 đến 30/12/2026, tài khoản GitHub ghi nhận **2.159 contributions** trải trên **118 ngày** có hoạt động:

| Chỉ số | Số liệu 2026 |
| --- | --- |
| Tổng contributions | 2.159 |
| Commit trên repo public | 1.112 (trên 27 repo) |
| Pull requests | 152 (trên 8 repo) |
| Đóng góp ở repo private | 792 |
| Repo tạo mới trong năm | 29 (20 repo gốc, 9 fork) |
| Chuỗi ngày dài nhất (streak) | 113 ngày (09/09–30/12) |
| Tháng cao điểm nhất | Tháng 10 (1.058 contributions) |
| Ngày dày đặc nhất | 21/11 (160 contributions) |
| Repo public nhiều star nhất | `001123/lab-ipxe-os` (54 stars) |

Nhịp đóng góp theo từng tháng nhìn vào là thấy ngay giai đoạn nào mình đang cắm đầu code:

| Tháng | Contributions | Số ngày có hoạt động | Mảng việc chính |
| --- | --- | --- | --- |
| 01–06/2026 | 0 | 0 | Không có hoạt động trên GitHub cá nhân |
| 07/2026 | 1 | 1 | Fork thử `LoPass` |
| 08/2026 | 27 | 4 | Bắt đầu chuỗi lab Proxmox, RKE2, Talos |
| 09/2026 | 277 | 22 | Bare-metal/GitOps, `lab-ipxe-os`, mở KD Labs và `Simple OTP` |
| 10/2026 | 1.058 | 31 / 31 | Đỉnh điểm: ZTP/iPXE, thử nghiệm AI/SDLC, `KD Code`, nhiều repo private |
| 11/2026 | 699 | 30 / 30 | `KD Learn` (225 commit, 90 PR), phát hành `KD Code`, dựng và làm lại blog |
| 12/2026 | 97 | 30 (tới 30/12) | Duy trì viết bài mỗi ngày (31 bài song ngữ), chuyển máy sang Windows 11 |

Xét theo ngôn ngữ chính của các repo public có commit, **TypeScript** đứng đầu với 655 commit (gần 59%). Đứng sau là **Astro** (225 commit, từ trang này và `kd-io-vn`), **Shell** (117 commit từ loạt script homelab), và **JavaScript** (56 commit). Phần còn lại rải rác ở Jinja, HTML, Markdown, Python, Jupyter Notebook và một bản thử nghiệm nhỏ bằng Rust (`ipxe-ztp-rs`).

Còn 792 contributions nằm ở các repo private, phần lớn rơi vào tháng 10 và tháng 11, nên bảng dưới chỉ đi sâu vào những repo public mà bạn có thể bấm vào xem code thật.

## Tháng 8–10: chuỗi lab bare-metal, GitOps và cú hit bất ngờ `lab-ipxe-os`

Làn sóng commit đầu tiên của nửa cuối năm lại nằm ở mảng hạ tầng và homelab. Từ giữa tháng 8 đến đầu tháng 10, mình dựng một loạt repo thử nghiệm cài đặt máy vật lý (bare-metal), ảo hoá và Kubernetes theo kiểu GitOps:

- `proxmox-rancher-rke2-lab`, `lab-talos-cluster-api`, `gitops-opennebula`, `lab-harvester-gitops` (77 commit), `lab-rke2-gitops` (36 commit), `lab-proxmox-scripts` và `lab-hetzner-gitops-k3s` (17 commit).
- Vài repo trong số này giờ đã gắn nhãn `DEPRECATED`. Mình giữ lại nguyên lịch sử vì chúng làm đúng việc cần làm lúc đó: kiểm chứng xem một stack có đáng dùng tiếp hay nên bỏ sớm.

Thứ sống sót và được cộng đồng chú ý nhiều nhất từ đợt vọc đó là [`001123/lab-ipxe-os`](https://github.com/001123/lab-ipxe-os) (70 commit, 12 bản release từ `v0.0.1` đến `v0.0.12`, **54 stars**). Đây là một server iPXE và Cloud-Init viết bằng **Bun + TypeScript**, đóng gói thành **single binary** kèm Web UI, SQLite và cơ chế chống boot-loop theo địa chỉ MAC. Cắm dây mạng vào là nó tự cài Ubuntu Server 24.04, Talos Linux hoặc openSUSE Leap Micro, rồi tự bootstrap K3s/RKE2 kèm ArgoCD.

Sau `lab-ipxe-os`, mình còn tách thêm `lab-v-ipxe` (28 commit) để tinh gọn riêng cho Ubuntu autoinstall và thử viết lại một phiên bản ZTP bằng Rust (`ipxe-ztp-rs`) để so cảm giác triển khai single binary giữa Bun và Rust.

## Tháng 9–11: mở KD Labs và làm công cụ cho chính mình

Cuối tháng 9, mình mở tổ chức [`kd-labs-io`](https://github.com/kd-labs-io) và dựng trang chủ [`kd-io-vn`](https://github.com/kd-labs-io/kd-io-vn) (45 commit bằng Astro) để gom các sản phẩm mã nguồn mở và bài nghiên cứu kỹ thuật vào một chỗ. Ba dự án chiếm nhiều công sức nhất ở đây đều xuất phát từ nhu cầu mình dùng hằng ngày.

### Simple OTP: app 2FA không đụng tới mạng

[`kd-labs-io/simple-otp`](https://github.com/kd-labs-io/simple-otp) (30 commit) là app 2FA mã nguồn mở cho iOS và Android, thiết kế kiểu **zero-network**: không xin quyền truy cập mạng, không đồng bộ đám mây, khoá chính lưu trong Keychain/Keystore và mã hoá bằng AES-256-GCM. App đã lên [Apple App Store](https://apps.apple.com/us/app/simple-otp/id6816673973) trong tháng 10. Về sau khi mình chuyển máy code sang Windows 11, pipeline GitHub Actions của repo này vẫn build và ký bản iOS ổn định mà không cần mở máy Mac.

### KD Code: extension VS Code cho nhiều coding agent

Cuối tháng 10 mình bắt đầu viết [`kd-labs-io/kd-code-extension`](https://github.com/kd-labs-io/kd-code-extension) (168 commit, 8 bản release `v0.0.1`–`v0.0.8` trong tháng 11). Mình đã viết riêng một bài giải thích [vì sao mình làm KD Code](/blog/why-i-built-kd-code/). Tóm gọn lại: mình muốn ở lại VS Code gốc, cắm được nhiều coding agent (Claude, Codex, OpenCode) qua chuẩn **Agent Client Protocol (ACP)**, chạy song song từng cuộc hội thoại trong **git worktree** riêng, so diff kiểu Best-of-N và đẩy trace qua OpenTelemetry. Extension hiện đã có trên Visual Studio Marketplace và Open VSX.

### KD Learn: dự án bận rộn nhất trên GitHub năm nay

Nếu chỉ nhìn số liệu trên GitHub thì [`kd-labs-io/kd-learn`](https://github.com/kd-labs-io/kd-learn) là repo sôi động nhất trong cả năm 2026: **225 commit** và **90 PR**, phần lớn dồn vào tuần giữa tháng 11. Hai ngày cao điểm nhất năm của mình (21/11 với 160 contributions và 22/11 với 133 contributions) đều dành cho repo này.

KD Learn là một ứng dụng học tập có AI hướng dẫn, viết lại từ đầu theo hướng web **self-hosted** (monorepo pnpm + Turborepo, UI dùng Astryx, hướng tới bản mobile bằng Capacitor). Luồng học chia làm ba agent dùng chung lịch sử buổi học: `Prober` đo mức hiểu hiện tại, `Teacher` lên kế hoạch dạng DAG và giảng từng bước, còn `Practitioner` ra bài luyện từ **knowledge graph** trích xuất sau mỗi buổi.

Ngoài nhóm repo trong KD Labs, tháng 10 và 11 mình còn rẽ sang vài thử nghiệm khác: `dsh-bot-demo-mvp-1` (63 commit thử luồng gate SDLC bằng AI), `happier-chat` (29 commit), hai repo bên `happier-solutions` là `tmdn` (56 commit, monorepo Astro + Cloudflare D1) và `happier-image-converter` (app nén và chuyển đổi ảnh chạy hoàn toàn bằng WebAssembly trong trình duyệt). Mình cũng gửi được một PR đã merge vào [`Emanuele-web04/synara#2008`](https://github.com/Emanuele-web04/synara/pull/2008) (hỗ trợ kéo thả thư mục từ editor vào composer) và một PR dịch tiếng Việt cho [`neuland/micro-frontends#108`](https://github.com/neuland/micro-frontends/pull/108).

## Tháng 11–12: làm lại `buikhuongduy.com` và 60 bài blog song ngữ

Ngày 08/11, mình tạo repo [`001123/buikhuongduy-com`](https://github.com/001123/buikhuongduy-com). Tính tới cuối tháng 12, repo này có **180 commit** và **53 PR**, đứng thứ hai chỉ sau `kd-learn`.

Cuối tháng 11, mình dành 3 ngày (26–28/11) làm lại gần như toàn bộ giao diện trang cá nhân cùng các coding agent, giữ ngưỡng **100 điểm Lighthouse** bằng CI để khỏi vừa thêm tính năng vừa làm chậm trang. Chi tiết cách chia việc và gỡ từng nút thắt hiệu năng mình đã ghi lại ở [bài làm lại trang trong 3 ngày](/blog/revamping-my-site-with-ai-agents/) và [bài 100 điểm Lighthouse](/blog/perfect-lighthouse-score/).

Phần khiến mình bất ngờ nhất khi đếm lại file trong `src/content/blog/` là tốc độ viết. Chỉ trong hai tháng 11 và 12, mình đăng **60 bài blog song ngữ** (60 bản tiếng Việt và 60 bản tiếng Anh, tức 120 file Markdown): **29 bài trong tháng 11** và **31 bài trong tháng 12**.

Phân bổ 60 bài theo nhóm chủ đề:

| Chủ đề | Số bài | Điểm nhấn |
| --- | --- | --- |
| AI & Agents | 12 | AI-Native, KD Code, A2UI 1.0, Vercel UI SDK, Promptfoo, Claude Opus 5.6, Claude Code trên codebase lớn |
| DevOps & Tooling | 10 | Fast CI dưới 30s, Kubernetes cho FE, Vite 2026, Bun 1.5, pnpm 12, Portless, PostgreSQL 19, MySQL vs PostgreSQL |
| HackerRank | 6 | Tự kiểm tra kỹ năng qua 5 chứng chỉ (SQL, Problem Solving, JS, REST API, Node.js) và bài nhìn lại phỏng vấn |
| React | 5 | React 19.3, React Compiler, Astryx, StyleX, so sánh React vs Vue vs Angular cuối 2026 |
| DSA | 5 | Căn bản DSA, Big-O, tự cài đặt cấu trúc dữ liệu bằng TypeScript, Two Sum, LeetCode 121 |
| Hiệu năng | 4 | 100 điểm Lighthouse, PageSpeed Insights, gtag + Partytown, Rocket Loader phá Astro View Transitions |
| Web Platform | 4 | DBSC, HTML-in-Canvas, HTTP security headers trên Cloudflare Pages, luật browser engine trên iOS |
| TypeScript | 4 | TypeScript 7.1 RC, Generics, `type` vs `interface`, 10 hiểu lầm hay gặp |
| Front-end System Design | 3 | Cheatsheet, Autocomplete, Micro-frontends |
| Next.js | 3 | Rendering modes trên App Router, 4 lớp caching, Cloudflare Cache Rules cho Next.js |
| Astro & Ghi chép cá nhân | 4 | Lý do chọn Astro, Astro tháng 10/2026, lời chào, [chuyển từ macOS sang Windows 11](/blog/switching-from-macos-to-windows-11/) |

Cũng trong tháng 12, mình chuyển máy làm việc chính từ macOS sang mini PC chạy Windows 11 + WSL2, rồi ghi lại luôn phần dựng môi trường và 4 cái bẫy OpenSSH khi chép key sang máy mới.

## Mấy điều đọng lại sau 4 tháng commit liên tục

Làm 90 PR cho `kd-learn`, 53 PR cho blog, hay đập lại toàn bộ giao diện trong 3 ngày đều nhờ chạy song song với coding agent. Tốc độ tăng lên là chuyện thấy ngay, nhưng chỗ giúp mình dám merge nhanh lại nằm ở lớp kiểm tra đứng chặn ở cửa: `astro check`, Lighthouse CI khoá ngưỡng 100, pre-push hook và unit test cho phần logic. Thiếu mấy hàng rào đó thì code nhanh chỉ làm bug xuất hiện nhanh hơn.

Đợt tháng 8–9 mình cũng tập quen với chuyện mở nhiều lab nhỏ rồi gắn `DEPRECATED` sớm. Phần lớn đống repo Proxmox, Harvester, OpenNebula hay Talos không đi tới production. Đổi lại, chính cảm giác khó chịu khi cứ phải cài OS bằng tay mới đẻ ra `lab-ipxe-os`, repo được nhiều người quan tâm nhất trong năm.

Cuối cùng là chuyện viết. 60 bài trong hai tháng ép mình phải tự chạy lại ví dụ thay vì nhớ mang máng. Khá nhiều chỗ tưởng mình đã chắc (như các lớp cache của Next.js, độ phức tạp Big-O, hay cách `_headers` chạy trên Cloudflare Pages) tới lúc bắt tay viết code minh hoạ mới lộ ra chi tiết sai.

## Qua năm 2027

Mình không đặt mục tiêu con số commit hay giữ streak bằng mọi giá. Việc muốn làm tiếp trong năm tới khá cụ thể: hoàn thiện tiếp **KD Code** và **KD Learn** (sang phase mobile), giữ **Simple OTP** ổn định, và tiếp tục viết đều trên blog này mỗi khi gặp vấn đề hay hoặc công nghệ mới đáng mổ xẻ.

Cảm ơn bạn đã đọc bài hoặc ghé qua các repo của mình trong năm 2026. Chúc bạn một năm 2027 nhiều sức khoẻ và ít bug production.
