---
title: "Từ macOS sang Windows 11: ghi chú dựng lại máy code"
seoTitle: "Chuyển từ macOS sang Windows 11 để code"
description: "Đang có sẵn một mini PC, mình muốn thử chuyển từ macOS sang làm việc trên Windows 11. Đây là cách mình dựng lại máy code: PowerShell 7, chia việc cho winget, Scoop và mise, code trong WSL2, sửa PATH, cấu hình Git, và build iOS không cần Mac."
pubDate: 2026-12-01T22:00:00+07:00
tags: [windows, wsl, tooling, macos]
---

:::tldr
- Máy mới: mini PC AMD Ryzen 7 8745HS, 64GB RAM, SSD 512GB, Windows 11. Ưu tiên công cụ miễn phí.
- Việc đầu tiên: cài **PowerShell 7** bằng winget, bản 5.1 có sẵn của Windows đã cũ.
- Thay Homebrew bằng hai công cụ: **winget** cho app có giao diện hoặc cần Admin, **Scoop** cho tool dòng lệnh.
- Runtime theo project (Node, Bun) để **mise** lo, thay cho nvm. Riêng pnpm trên Windows cài bằng script chính thức.
- Code chính nằm trong **WSL2 Ubuntu**, ở `~/code` chứ không ở `/mnt/c`.
- Không cần Mac vẫn ra được bản iOS: Simple OTP build iOS trên **GitHub Actions**, Android build ngay trên máy.
:::

Trước giờ mình code trên macOS. Đang có sẵn một mini PC để không, nên mình muốn thử trải nghiệm Windows cho việc code hằng ngày. Máy là AMD Ryzen 7 8745HS (iGPU 780M), 64GB RAM, SSD 512GB, chạy Windows 11.

Mình làm FE và Fullstack, nên cần một máy code được Node, Docker, Android, và vẫn ship được app iOS. Bài này là ghi chú những gì mình đã cài và cấu hình, theo đúng thứ tự mình làm. Phần lớn công cụ trong bài đều miễn phí.

## Việc đầu tiên: PowerShell 7

Windows 11 có sẵn Windows PowerShell 5.1. Bản này cũ, nhiều script và hướng dẫn mới viết cho PowerShell 7. Nên lệnh đầu tiên mình chạy là:

```powershell
winget install --id Microsoft.PowerShell --source winget
```

Mở `pwsh`, chạy `$PSVersionTable.PSVersion` để chắc là 7.x. Sau đó vào Windows Terminal, Settings, Startup, chọn profile mặc định là **PowerShell** (bản 7, không phải "Windows PowerShell"). Nếu bạn code chủ yếu trong WSL thì chọn Ubuntu cũng được.

## Homebrew trên Windows là gì?

Không có một công cụ nào thay trọn Homebrew. Mình dùng ba thứ, mỗi thứ một việc:

| Tình huống | Dùng | Lý do |
| --- | --- | --- |
| App có giao diện: VS Code, Chrome, Docker Desktop, PowerToys | winget | Installer chính thức, có Start menu, dịch vụ, tự cập nhật |
| Cần quyền hệ thống: VC++ Redist, PowerShell 7 | winget | Phải ghi vào hệ thống, cần Admin |
| Tool dòng lệnh chỉ cần một bản: git, ripgrep, fzf, jq, gh | Scoop | Không cần Admin, PATH gọn, gỡ sạch |
| Font có icon cho terminal | Scoop | Bucket `nerd-fonts` cài một lệnh |
| Runtime đổi phiên bản theo project: Node, Bun, Python | mise | Ghi phiên bản trong `mise.toml`, vào thư mục là tự đổi |

Quy tắc ngắn: có giao diện hoặc cần Admin thì winget, tool CLI một phiên bản thì Scoop, cần phiên bản theo project thì mise. Mỗi tool chỉ cài bằng một cách, nếu không PATH sẽ có hai bản và bạn không biết lệnh đang chạy bản nào.

## Scoop cho tool dòng lệnh

[Scoop](https://scoop.sh/) là thứ gần Homebrew nhất mình tìm được. Mọi thứ cài vào `~\scoop` của user, không hiện UAC. Scoop dùng "shim", nên PATH chỉ thêm đúng một thư mục `~\scoop\shims`. Gỡ bằng `scoop uninstall` là sạch, không để lại rác trong registry.

Cài trong PowerShell 7 thường, không chạy Admin:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression
scoop install git          # Scoop cần git để thêm bucket
scoop bucket add extras
scoop bucket add nerd-fonts
```

Mặc định Scoop chỉ có bucket `main`. Nhiều gói nằm ở `extras` hay `nerd-fonts`, chưa thêm bucket mà cài là sẽ gặp lỗi `Couldn't find manifest`.

Những gói mình cài:

```powershell
scoop install aria2 7zip gsudo ripgrep fd fzf bat jq delta starship zoxide gh lazygit less
scoop install nerd-fonts/FiraCode-NF
```

`gsudo` thay cho `sudo` quen tay trên Mac. `aria2` giúp Scoop tải nhiều luồng, nhưng sẽ in cảnh báo `WARN Scoop uses 'aria2c'` mỗi lần cài. Đó không phải lỗi, tắt bằng `scoop config aria2-warning-enabled false`.

Font mình dùng là Fira Code bản Nerd Font, có ligature và icon cho starship, lazygit. Trong VS Code đặt `"editor.fontFamily": "FiraCode Nerd Font, Fira Code, Consolas, monospace"` và `"editor.fontLigatures": true`. Font cài ở phía Windows nên VS Code mở project trong WSL vẫn dùng được.

Một gợi ý Scoop hay hiện sau khi cài các tool viết bằng Rust là `extras/vcredist2022`. Đây là Visual C++ Runtime, mình để winget lo vì nó là runtime hệ thống:

```powershell
winget install --id Microsoft.VCRedist.2015+.x64 -e
```

## winget cho app có giao diện

winget có sẵn trong Windows 11. Danh sách app của mình:

```powershell
winget install --id Microsoft.WindowsTerminal -e
winget install --id Microsoft.VisualStudioCode -e
winget install --id Docker.DockerDesktop -e
winget install --id Microsoft.PowerToys -e
winget install --id Google.Chrome -e
winget install --id Mozilla.Firefox -e
winget install --id Bruno.Bruno -e
winget install --id Google.AndroidStudio -e
```

Cờ `-e` để cài đúng ID, tránh nhầm gói trùng tên. Bruno thay Postman: miễn phí, request lưu thành file ngay trong repo. Git mình đã cài qua Scoop nên không cài thêm `Git.Git` bằng winget.

## mise thay cho nvm

[mise](https://mise.jdx.dev/) quản lý phiên bản Node, Bun, Python... theo từng project. Nó đọc `mise.toml`, và đọc luôn `.nvmrc`, `.node-version` có sẵn trong repo cũ.

```powershell
irm https://mise.run/powershell | iex
```

Rồi thêm dòng này vào `$PROFILE` (mở bằng `notepad $PROFILE`):

```powershell
(&mise activate pwsh) | Out-String | Invoke-Expression
```

Dùng thử:

```powershell
mise use -g node@lts       # mặc định cho cả máy
mise use -g bun@latest     # Bun cũng qua mise
mise doctor
```

**pnpm là ngoại lệ.** Trên Windows mình cài pnpm bằng script chính thức `irm https://get.pnpm.io/ps1 | iex`, không qua mise. Script tự đặt `PNPM_HOME` và thêm vào PATH, nên `pnpm add -g` chạy được ngay. Phiên bản pnpm theo project thì đã có trường `packageManager` trong `package.json` lo, cập nhật bằng `pnpm self-update`. Cài thêm bằng mise nữa là có hai bản pnpm.

Bun thì khác: nó không tự đổi phiên bản theo project, nên để mise pin trong `mise.toml`.

Còn CLI viết bằng JS mà hướng dẫn ghi `npm install -g`, mình đổi thành `pnpm add -g`. pnpm dùng chung store nên đỡ tốn SSD, và mọi tool global nằm chung một chỗ trong `PNPM_HOME`.

## Code trong WSL2

Phần code chính mình để trong WSL2 Ubuntu:

```powershell
wsl --install -d Ubuntu
```

Repo nằm ở `~/code` bên trong Linux, không nằm ở `/mnt/c`. WSL đọc ghi ổ C chậm hơn nhiều so với ổ Linux của chính nó, `pnpm install` hay dev server sẽ thấy rõ.

Trong WSL mình cũng dùng mise, lần này cài cả Node lẫn pnpm bằng mise:

```bash
curl https://mise.run | sh
echo 'eval "$(~/.local/bin/mise activate bash)"' >> ~/.bashrc
mise use -g node@lts pnpm@latest
```

VS Code cài extension WSL, rồi gõ `code .` ngay trong terminal Ubuntu để mở project. Docker Desktop bật backend WSL2.

Code trong WSL còn tránh được một cái bẫy: Windows không phân biệt hoa thường trong tên file. `import "./Button"` trỏ tới `button.tsx` vẫn chạy trên máy Windows nhưng lỗi trên CI Linux. Lỡ cần đổi tên chỉ khác hoa thường thì dùng `git mv button.tsx Button.tsx`.

## Lỗi "command not found" sau khi cài

Cài xong một tool, gõ lệnh vẫn báo không tìm thấy, vì thư mục chứa file chạy chưa có trong PATH của user.

Claude Code bản native cài vào `%USERPROFILE%\.local\bin`, thư mục này chưa có trong PATH. mise cũng nằm ở đó. Thêm một lần là dùng được cả hai:

```powershell
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:USERPROFILE\.local\bin", "User")
```

`mise doctor` thì báo `mise shims are not on PATH`. Thêm thư mục shims để VS Code và các app khác (không chỉ terminal đã chạy `mise activate`) cũng thấy Node của mise:

```powershell
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:LOCALAPPDATA\mise\shims", "User")
```

Sửa xong phải đóng hẳn mọi terminal và VS Code rồi mở lại, app đang mở vẫn giữ PATH cũ. Muốn biết một lệnh đang chạy từ đâu: `Get-Command node`.

:::advanced
## Hai bản Git, hai file cấu hình

Git trong WSL và Git for Windows là hai bản riêng, mỗi bản có `~/.gitconfig` riêng. Dùng cả hai thì phải cấu hình cả hai, và khác nhau ở `core.autocrlf`:

```bash
# Trong WSL, nơi code chính
git config --global init.defaultBranch main
git config --global core.autocrlf input
```

```powershell
# Git for Windows, chỉ khi có repo nằm trên ổ Windows
git config --global init.defaultBranch main
git config --global core.autocrlf true
```

`input` giữ LF khi checkout và luôn commit ra LF, đúng cho code trong WSL. `true` đổi sang CRLF khi checkout và đổi về LF khi commit, chỉ hợp với repo trên ổ Windows. Cách chắc nhất là thêm vào từng repo một file `.gitattributes`:

```
* text=auto eol=lf
```

SSH key mình tạo trong WSL bằng `ssh-keygen -t ed25519`, rồi dán public key vào GitHub.

## Giới hạn WSL trên SSD 512GB

512GB không rộng khi có Docker, Android emulator và vài repo `node_modules`. File `%UserProfile%\.wslconfig` của mình:

```ini
[wsl2]
memory=24GB
processors=8

[experimental]
sparseVhd=true
```

`sparseVhd` cho ổ ảo của WSL trả lại dung lượng khi file bên trong bị xoá. Ngoài ra mình chạy `docker system prune` định kỳ và `scoop cleanup *` để xoá các bản cũ.

## Dựng lại máy nhanh hơn ở lần sau

Cả Scoop và winget đều xuất được danh sách gói:

```powershell
scoop export > scoopfile.json
winget export -o winget.json
```

Sang máy mới chạy `scoop import scoopfile.json` và `winget import -i winget.json`. Hai file này nên nằm chung một repo dotfiles.
:::

## Phím tắt và thói quen Mac

| Mac | Windows |
| --- | --- |
| Cmd | Ctrl |
| Spotlight | Win, hoặc PowerToys Run (Alt+Space) |
| Mission Control | Win+Tab |
| Cmd+Shift+4 | Win+Shift+S |
| Cmd+Tab | Alt+Tab |
| Khoá máy | Win+L |

PowerToys (miễn phí) giúp giữ lại khá nhiều thói quen: Keyboard Manager để remap phím, PowerToys Run thay Spotlight, FancyZones để xếp cửa sổ. Gõ tiếng Việt thì dùng UniKey hoặc EVKey. Time Machine thì thay bằng File History hoặc đồng bộ lên cloud.

Vài việc hệ thống mình làm thêm: bật Device Encryption và lưu recovery key ra chỗ khác ngoài máy, tắt quảng cáo và gợi ý ở Start, cài driver chipset và GPU từ trang của AMD để iGPU 780M chạy ổn định.

## Trên Windows thì build iOS thế nào?

Mình có app [Simple OTP](https://apps.apple.com/us/app/simple-otp/id6816673973) đang có trên App Store. Mà Xcode chỉ chạy trên macOS.

Phần build iOS của Simple OTP đã chạy trên GitHub Actions từ trước, runner macOS lo việc build và đẩy lên. Mình test trên iPhone thật qua Expo Go hoặc TestFlight. Bản Android thì build ngay trên máy bằng Android Studio, 64GB RAM chạy emulator thoải mái.

Nếu bạn cũng muốn code trên Windows mà vẫn làm app iOS, dựng CI build iOS trước là đỡ phụ thuộc vào máy Mac.

## Kết

Sau khi chia việc rõ cho winget, Scoop và mise, và chuyển code vào WSL2, mình làm được hết các việc hằng ngày trên Windows: web, Node, Docker, Android, và ship iOS qua CI. Những chỗ dễ vấp là PATH và hai bản Git, mình đã ghi lại ở trên để lần sau đỡ phải mò.
