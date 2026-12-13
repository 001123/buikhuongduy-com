---
title: "pnpm 12 có gì mới? Vì sao install vẫn chạy mà CI có thể đỏ?"
seoTitle: "pnpm 12 có gì mới? Rust, lockfile và cách nâng từ pnpm 11"
description: "Mình thử pnpm 11 và 12 trên cùng lockfile của blog, so sánh exit code khi kiểm tra peer dependency và xem cần sửa gì trong CI, Git dependency và cấu hình Node.js."
pubDate: 2026-12-13T21:15:00+07:00
category: devops
tags: [pnpm, nodejs, ci-cd, tooling, release]
---

:::tldr
- Team pnpm viết lại CLI bằng Rust. Bản 12 vẫn đọc được `pnpm-lock.yaml` và dùng chung store với bản 11. Cứ giữ lockfile cũ khi nâng cấp.
- `pnpm install --resolution-only` đã bị bỏ. Lệnh thay thế `pnpm peers check` trả về **exit code 1** nếu có peer bị thiếu hoặc sai version. Nên thử ngay trên pnpm 11 trước khi đổi CI.
- Nếu cài Node.js global qua pnpm, bạn có thể `cd` vào repo rồi chạy `node` đúng version của dự án. Từ 12.7, pnpm đọc cả `.nvmrc` và `.node-version`.
- Repo có Git dependency nên kiểm tra các URL SSH trong lockfile. Nâng pnpm xong, những dòng cũ vẫn nằm đó.
:::

Đọc [What's different in pnpm 12](https://pnpm.io/blog/whats-different-in-pnpm-12), mình thấy có một thay đổi trông khá đơn giản. Nếu CI đang dùng `--resolution-only` để kiểm tra peer dependency, bạn chỉ cần sửa một dòng:

```diff
- pnpm install --resolution-only
+ pnpm peers check
```

Mình thử cả hai lệnh trên bản sao `package.json`, `pnpm-workspace.yaml` và `pnpm-lock.yaml` của blog này. Cùng một lỗi peer dependency, nhưng kết quả khác nhau:

| Lệnh | pnpm 11.29.1 | pnpm 12.29.0 |
|---|---|---|
| `pnpm install --resolution-only` | Cảnh báo, exit 0 | Không nhận flag, exit 2 |
| `pnpm peers check` | Báo lỗi peer, exit 1 | Báo lỗi peer, exit 1 |

Vậy là mình có thể làm CI đỏ ngay trên pnpm 11, chỉ bằng cách đổi lệnh.

## Install thành công, sao vẫn sai peer?

[Workflow của blog](/blog/fast-ci-under-30-seconds/) dùng `pnpm install --frozen-lockfile`. Mình chạy lại với pnpm 12.29.0, cài được 853 package. SHA-256 của `pnpm-lock.yaml` trước và sau khi cài giống hệt nhau.

Chạy `pnpm peers check` thì ra:

```text
✕ unmet peer proxy-agent
  Installed: 6.5.0
  Wanted:
    >=8.0.1:
      @puppeteer/browsers@3.2.6
```

Mình không khai báo `proxy-agent` trong `package.json`. Dùng `pnpm why proxy-agent` mới thấy cả hai nhánh đều đi từ Lighthouse CI:

```text
@lhci/cli
├── proxy-agent@6.5.0
└── lighthouse
    └── puppeteer-core
        └── @puppeteer/browsers@3.2.6
            └── proxy-agent@6.5.0
```

Trong lockfile, `@puppeteer/browsers` đánh dấu `proxy-agent` là **optional peer**. Thiếu hẳn thì được. Nhưng ở đây có sẵn bản `6.5.0`, thấp hơn mức `>=8.0.1` mà package yêu cầu.

[`--frozen-lockfile`](https://pnpm.io/cli/install#--frozen-lockfile) yêu cầu pnpm cài được từ lockfile mà không cần sửa file. Một lockfile khớp với `package.json` vẫn có thể chứa peer sai version như trên. Còn [`pnpm peers check`](https://pnpm.io/cli/peers) đọc lockfile để tìm chính những chỗ đó.

Có một chi tiết dễ bỏ qua khi đổi branch. Mặc định, lệnh này ưu tiên lockfile của lần cài gần nhất trong `node_modules`. Nếu vừa checkout PR và muốn kiểm tra đúng file trong Git trước khi cài lại, mình dùng:

```sh
pnpm peers check --lockfile-only
```

Nếu CI cũ chỉ in cảnh báo, mình sẽ chạy lệnh này trên branch chính trước để biết đang có bao nhiêu lỗi. Với blog này, mình sẽ xem `@lhci/cli` có bản nào cập nhật `proxy-agent` chưa, trước khi tính chuyện ép version cho cả dependency tree bằng `overrides`.

## Hai chỗ trong CI mình sẽ kiểm tra tiếp

**Boolean flag.** Một số script ghép lệnh kiểu `pnpm install --frozen-lockfile "$FROZEN"`. Mình thử trong một project trống với pnpm 12.29.0. Truyền riêng `true` hay `false` đều ra exit 2. Nếu muốn giữ biến môi trường trong shell, thêm dấu `=`:

```sh
pnpm install --frozen-lockfile="$FROZEN"
```

Nếu CI luôn cài từ lockfile đã commit, viết `pnpm install --frozen-lockfile` là đủ. Khi chủ động cho phép cập nhật lockfile, dùng `pnpm install --no-frozen-lockfile`.

**Pin version.** Mình cố tình gõ thiếu chữ `e` cuối trong `pnpm-workspace.yaml`:

```yaml
minimumReleaseAg: 1440
```

Chưa pin pnpm trong `package.json`, lệnh `install` in warning, gợi ý `minimumReleaseAge` rồi chạy tiếp. Giữ nguyên file YAML, thêm `"packageManager": "pnpm@12.29.0"` vào `package.json`, chạy lại thì gặp `ERR_PNPM_UNRECOGNIZED_WORKSPACE_SETTINGS`.

Khi version đang chạy khớp với bản project yêu cầu, pnpm 12 coi key lạ là lỗi. Nếu bạn vừa pin pnpm và CI bắt đầu báo lỗi ở một dòng YAML đã có từ lâu, giờ bạn biết vì sao. [Hướng dẫn nâng từ pnpm 11](https://pnpm.io/migration-v11) cũng nhắc tới `confirmModulesPurge`, một setting hợp lệ ở bản 11 nhưng bản 12 đã bỏ.

## Vẫn là lockfile cũ, vậy khi nào có diff?

Từ [pnpm 12.0](https://pnpm.io/blog/releases/12.0), bản CLI viết bằng Rust đã stable và chạy được mà không cần Node.js. Còn để chạy `astro build` cho blog này, mình vẫn cần Node.js. Bản 11 và 12 dùng chung format lockfile và store, nên mình sẽ không xoá `pnpm-lock.yaml` để cài lại từ đầu.

Có hai trường hợp mình muốn xem kỹ diff khi pnpm phải resolve lại dependency.

### Laptop dùng SSH, CI dùng HTTPS

Trước đây, pnpm 11 có thể ghi URL `git@github.com:…` vào lockfile vì máy người tạo file có sẵn SSH key. Runner chỉ có quyền truy cập qua HTTPS lại không clone được.

Với GitHub, GitLab và Bitbucket, pnpm 12 dùng URL HTTPS chuẩn của host khi resolve. Ví dụ, `github:owner/repo` và `git+ssh://git@github.com/owner/repo.git` đều trỏ về cùng một URL HTTPS. Máy nào muốn dùng SSH thì cấu hình `url.<base>.insteadOf` trong Git trên máy đó. Repo private vẫn cần cấp quyền cho runner.

**Entry SSH cũ không tự đổi.** Chạy `pnpm update <package>` cho đúng dependency rồi xem cả URL lẫn commit SHA trong diff, nhất là khi dependency trỏ tới một branch. Git server tự host vẫn giữ nguyên URL bạn khai báo.

### Chỉ đổi thứ tự workspace mà peer cũng đổi

Giả sử `a` phụ thuộc `b`, `b` lại phụ thuộc `a`. Khi resolve peer, pnpm phải biết dừng ở đâu để khỏi đi vòng mãi. Nếu cứ gặp lại package nào thì dừng ở đó, đi từ `a` và đi từ `b` có thể cho ra hai kết quả khác nhau.

Trong [issue #13865](https://github.com/pnpm/pnpm/issues/13865), team pnpm thử đảo thứ tự duyệt hai nhánh của cùng một dependency graph. Một thứ tự cho ra 11 node, thứ tự kia cho ra 16. Cả 5 node chênh lệch đều là những package có thêm hậu tố `(w@2.0.0)`, tức là dùng bản `2.0.0` của peer `w`.

pnpm 12 sắp các package trong vòng theo package ID để luôn ngắt ở cùng một chỗ. Lần đầu resolve lại, bạn có thể thấy những dòng có hậu tố như trên thay đổi trong phần `snapshots` của lockfile. Cài với `--frozen-lockfile` vẫn dùng nguyên file cũ.

:::advanced
Theo [số liệu của team pnpm](https://pnpm.io/blog/releases/12.0), bước resolve peer ở workspace lớn có nhiều vòng phụ thuộc nhanh hơn 2–3 lần và dùng ít bộ nhớ hơn khoảng 25%. Với blog này, log cài đặt ghi `resolution step is skipped`. Đo thời gian cả job CI ở đây sẽ chẳng cho mình biết resolver mới nhanh hơn bao nhiêu.

Trên Linux, `packageImportMethod: auto` thử hardlink trước reflink. Với btrfs và store đã có sẵn package, team pnpm đo được thời gian tạo `node_modules` giảm khoảng một nửa. ext4 vốn đã dùng hardlink, còn macOS vẫn ưu tiên clone. Nếu hay sửa trực tiếp file trong `node_modules`, nhớ là hardlink trỏ tới cùng file trong store. Trên filesystem hỗ trợ copy-on-write, đặt `packageImportMethod: clone` để có bản riêng.
:::

## `cd` vào repo là đổi Node.js

Giả sử máy bạn dùng Node.js 24, còn repo cũ có `.nvmrc` ghi `22`. Nếu bạn cài Node.js bằng `pnpm add -g node@24` và shell tìm thấy `node` của pnpm trước trên `PATH`, kết quả sẽ như sau:

```sh
node -v          # v24.x.x
cd legacy-app
node -v          # v22.x.x
```

Lệnh `node` ở đây đi qua một shim, chương trình nhỏ chọn runtime theo thư mục hiện tại. pnpm 12 hỗ trợ `devEngines.runtime` trong `package.json`. Từ [12.7](https://pnpm.io/blog/releases/12.7), shim còn đọc `.node-version` và `.nvmrc`. Trong cùng một thư mục, khai báo runtime ở `package.json` được ưu tiên trước, rồi tới `.node-version`, cuối cùng là `.nvmrc`.

Nếu `node -v` vẫn ra bản cũ, mình sẽ chạy `command -v node` trên macOS/Linux hoặc `where.exe node` trên Windows để xem shell đang gọi file nào. Cài pnpm 12 không tự thay `node` của nvm hay fnm.

Tên package manager cũng có nghĩa mới. Muốn thử Yarn 4 một lần, mình dùng `pnx yarn@4 --version`. Còn `pnpm add yarn@4` sẽ ghi Yarn làm package manager của project trong `package.json`. Nếu thật sự cần npm package `yarn` bản Classic làm dependency, ghi rõ nguồn: `pnpm add yarn@npm:yarn@1.22.22`.

## Mình sẽ nâng từ pnpm 11 thế nào?

Trước tiên mình chạy `pnpm peers check` trên bản 11 và lưu kết quả để so sánh. Sau đó, ở workspace root:

```sh
pnpm self-update 12
pnpm --version
pnpm install
git diff -- package.json pnpm-workspace.yaml pnpm-lock.yaml
```

Lúc bài công bố ra mắt, tag `latest` trên npm vẫn là pnpm 11. Ngày 13/12/2026, mình chạy `pnpm view pnpm dist-tags --json` thì cả `latest` và `latest-12` đều trỏ tới `12.29.0`. Mình vẫn ghi rõ `12` trong lệnh [`self-update`](https://pnpm.io/cli/self-update) để chọn đúng major. Nếu repo đã pin pnpm bằng `packageManager` hoặc `devEngines.packageManager`, lệnh này cập nhật luôn pin đó.

Nếu bật `engineStrict`, để ý cả dependency nằm dưới một package optional. Ví dụ app khai báo `adapter` trong `optionalDependencies`, `adapter` được cài và cần `parser` qua `dependencies`. Nếu `parser` đòi Node.js mới hơn bản đang dùng, pnpm 12 sẽ dừng cài đặt ở đó. Nếu chính `adapter` bị bỏ qua thì pnpm cũng bỏ qua nhánh này.

Cuối cùng, mình chạy lại `pnpm install --frozen-lockfile` và build như trên CI. Riêng với blog này, kết quả `pnpm peers check` trên hai bản giống nhau đến từng dòng. Lỗi `proxy-agent` đã có sẵn từ trước, nên nếu cập nhật Lighthouse CI để sửa lỗi này, mình sẽ tách ra một PR riêng.
