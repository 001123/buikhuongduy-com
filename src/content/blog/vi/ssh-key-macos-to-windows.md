---
title: "Copy SSH key từ macOS sang Windows 11: 4 cái bẫy của OpenSSH"
seoTitle: "Copy SSH key từ macOS sang Windows 11: 4 lỗi hay gặp"
description: "Copy private key từ Mac sang Windows 11 rồi SSH vẫn báo Permission denied? Đây là 4 cái bẫy của OpenSSH trên Windows: quyền NTFS, tên key không mặc định, file key hỏng format và known_hosts sau khi Rebuild server, kèm lệnh PowerShell để sửa."
pubDate: 2026-12-10T00:30:00+07:00
category: devops
tags: [ssh, openssh, windows, powershell, macos]
---

:::tldr
- Copy private key từ macOS sang Windows mà `ssh` vẫn báo `Permission denied (publickey)` thì gần như luôn là key bị **bỏ qua ngầm**. Chạy `ssh -v` trước để biết vì sao.
- **Quyền NTFS** quá rộng là lỗi hay gặp nhất. Windows không có `chmod 600`, phải dùng `icacls` để tắt kế thừa và chỉ giữ quyền cho user hiện tại.
- Key đặt **tên không mặc định** (ví dụ `m4`) thì `ssh` không tự tìm. Khai báo `IdentityFile` trong `~/.ssh/config`.
- Copy-paste nội dung key dễ dính **BOM, CRLF hoặc mất newline cuối file**. Kiểm tra bằng `ssh-keygen -y -f <key>`.
- Rebuild server trên Hetzner giữ IP nhưng đổi host key, nên phải xoá entry cũ bằng `ssh-keygen -R <IP>`.
:::

Mình copy private key `m4` từ MacBook sang mini PC Windows 11, bỏ vào `C:\Users\kd-mini\.ssh\`, rồi `ssh` vào server Hetzner. Kết quả chỉ có một dòng:

```
root@203.0.113.10: Permission denied (publickey).
```

Key đúng, server cũng đã có public key. Vấn đề là OpenSSH trên Windows có vài điều kiện mà macOS không có, và khi key không đạt, nó **bỏ qua key đó** rồi thử tiếp như chưa có gì xảy ra. Dòng cuối cùng bạn thấy chỉ là `Permission denied`.

Bài này đi qua 4 cái bẫy đó theo thứ tự hay gặp, mỗi cái có lệnh để kiểm tra và sửa. Mọi lệnh chạy trong PowerShell 7 với OpenSSH có sẵn của Windows 11 (`C:\Windows\System32\OpenSSH\ssh.exe`).

## Chạy `ssh -v` trước khi đoán

Đừng sửa mò. Thêm `-v` để `ssh` in ra nó đang thử key nào và vì sao bỏ:

```powershell
# -v in log debug, thêm -vv hoặc -vvv nếu cần chi tiết hơn
ssh -v root@203.0.113.10
```

Mấy dòng đáng đọc trong log:

| Dòng trong log | Nghĩa là |
| --- | --- |
| `identity file C:\\Users\\kd-mini/.ssh/id_ed25519 type -1` | Không có file key ở đường dẫn đó |
| `Load key "...": bad permissions` | Bẫy 1: quyền NTFS quá rộng |
| Không thấy `m4` trong danh sách `identity file` | Bẫy 2: `ssh` không biết có file `m4` |
| `Load key "...": invalid format` hoặc `error in libcrypto` | Bẫy 3: file key hỏng format |
| `REMOTE HOST IDENTIFICATION HAS CHANGED` | Bẫy 4: host key trong `known_hosts` đã cũ |
| `Offering public key: ...` rồi `Server accepts key` | Key ổn, nếu vẫn lỗi thì nhìn sang phía server |

## Bẫy 1: quyền NTFS bị kế thừa quá rộng

Đây là lỗi mình gặp nhiều nhất. Log `-v` sẽ có đoạn như sau:

```
Bad permissions. Try removing permissions for user: BUILTIN\\Users (S-1-5-32-545) on file C:/Users/kd-mini/.ssh/m4.
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
Permissions for 'C:\\Users\\kd-mini/.ssh/m4' are too open.
It is required that your private key files are NOT accessible by others.
This private key will be ignored.
Load key "C:\\Users\\kd-mini/.ssh/m4": bad permissions
```

Trên macOS, `chmod 600 ~/.ssh/m4` là xong. Windows không dùng permission bit kiểu Unix mà dùng ACL (Access Control List) của NTFS. File mới nằm trong một thư mục sẽ **kế thừa (inherit)** ACL của thư mục đó. Nếu đường đi của file có `Users`, `Authenticated Users` hay `Everyone`, file key cũng mang theo các nhóm đó.

Mấy trường hợp hay dính:

- File được cắt-dán (move) trong cùng một ổ đĩa. Move thường giữ ACL của chỗ cũ, ví dụ từ `C:\Temp` hay một thư mục chia sẻ.
- File nằm tạm ở thư mục gốc của ổ khác như `D:\`. Mặc định thư mục gốc cho `Authenticated Users` quyền sửa.
- Thư mục `.ssh` từng được tạo hoặc chỉnh quyền bằng tay, nên mọi file mới vào đều kế thừa quyền rộng.

OpenSSH trên Windows chỉ chấp nhận private key khi chủ sở hữu là user hiện tại, `SYSTEM` hoặc `Administrators`, và không có nhóm nào khác có quyền trên file. Sai một chút là bỏ key.

Xem ACL hiện tại:

```powershell
$key = "$HOME\.ssh\m4"

# Liệt kê ai đang có quyền trên file, dòng có (I) là quyền kế thừa
icacls $key
```

Sửa bằng `icacls`:

```powershell
# Tắt kế thừa và xoá hết quyền kế thừa đang có
icacls $key /inheritance:r

# Chỉ cho user hiện tại toàn quyền, tương đương chmod 600 bên macOS
icacls $key /grant:r "${env:USERNAME}:(F)"

# Gỡ quyền gán trực tiếp (nếu có) cho Users, Authenticated Users, Everyone.
# Dùng SID để chạy được cả trên Windows tiếng Việt
icacls $key /remove "*S-1-5-32-545" "*S-1-5-11" "*S-1-1-0"

# Kiểm tra lại: chỉ còn đúng một dòng cho user của bạn
icacls $key
```

Hai chỗ dễ sai:

- Viết `"${env:USERNAME}:(F)"` có dấu ngoặc nhọn. Nếu viết `"$env:USERNAME:(F)"`, PowerShell hiểu dấu `:` thứ hai là một phần của tên biến và chuỗi ra sai.
- Nếu `icacls` báo chủ sở hữu là user khác (hay gặp khi copy bằng tài khoản Admin), đổi chủ trước: `icacls $key /setowner "$env:USERNAME"`.

Cùng lỗi này cũng xảy ra với `~/.ssh/config`, lúc đó thông báo là `Bad owner or permissions on C:\\Users\\kd-mini/.ssh/config`. Cách sửa y hệt, chỉ đổi đường dẫn.

## Bẫy 2: tên key không phải tên mặc định

Khi không có `-i`, `ssh` chỉ thử các tên mặc định trong `~/.ssh`: `id_rsa`, `id_ecdsa`, `id_ecdsa_sk`, `id_ed25519`, `id_ed25519_sk`. Key của mình tên `m4`, nên `ssh` không hề đụng tới nó. Log `-v` chỉ liệt kê mấy file `id_*` với `type -1` (không tồn tại), không có dòng nào nhắc `m4`.

Cách nhanh là chỉ định key mỗi lần chạy:

```powershell
ssh -i $HOME\.ssh\m4 root@203.0.113.10
```

Cách gọn hơn là khai báo trong `C:\Users\kd-mini\.ssh\config`:

```
# Server Hetzner, gõ "ssh hetzner" là vào
Host hetzner
    HostName 203.0.113.10
    User root
    IdentityFile ~/.ssh/m4
    # Chỉ dùng key khai báo ở trên, không thử lần lượt mọi key
    IdentitiesOnly yes
```

`~` trong file config trên Windows vẫn trỏ về `C:\Users\<user>`, nên giữ được cú pháp giống macOS. `IdentitiesOnly yes` đáng thêm khi bạn có nhiều key: server thường ngắt kết nối sau vài lần thử sai (`Too many authentication failures`), và key đúng có thể chưa kịp được thử.

Sau đó chỉ cần:

```powershell
ssh hetzner
```

## Bẫy 3: file key hỏng format khi copy-paste

Nếu mở key trên Mac, copy nội dung rồi dán vào Notepad hay VS Code bên Windows, file mới có thể khác bản gốc ở vài byte mà mắt không thấy. OpenSSH sẽ báo `Load key "...": invalid format` hoặc `error in libcrypto` tuỳ bản.

Với một key ed25519 và `ssh-keygen` của OpenSSH 9.6, từng kiểu hỏng cho kết quả như sau:

| File key bị gì | Kết quả |
| --- | --- |
| Có UTF-8 BOM (3 byte `EF BB BF`) ở đầu file | Lỗi |
| Lưu dạng UTF-16 | Lỗi |
| Xuống dòng CRLF thay vì LF | Lỗi |
| Mất ký tự xuống dòng sau `-----END OPENSSH PRIVATE KEY-----` | Lỗi |
| Mất hoặc thiếu một đoạn base64 | Lỗi |
| Dòng base64 bị ngắt khác độ dài gốc | Vẫn đọc được |

BOM và UTF-16 hay đến từ Windows PowerShell 5.1: lệnh `>` và `Out-File` ở bản này mặc định ghi UTF-16 LE có BOM. PowerShell 7 mặc định UTF-8 không BOM, nên đây cũng là thêm một lý do để dùng PowerShell 7.

Cách kiểm tra nhanh nhất là nhờ chính `ssh-keygen` đọc file:

```powershell
# Đọc được thì in ra public key, không đọc được thì báo lỗi
ssh-keygen -y -f $key
```

Nếu key có passphrase, lệnh sẽ hỏi passphrase trước. Public key in ra phải giống nội dung file `m4.pub` trên Mac.

Nếu lỗi, xem vài byte đầu và byte cuối:

```powershell
# 3 byte đầu: EF BB BF là UTF-8 BOM, FF FE là UTF-16 LE
Format-Hex -Path $key -Count 3

# Byte cuối phải là 10 (LF). Ra 45 (dấu "-") là thiếu newline cuối file
[IO.File]::ReadAllBytes($key)[-1]

# True nghĩa là file đang dùng CRLF
(Get-Content $key -Raw).Contains("`r")
```

Ghi lại file với UTF-8 không BOM, LF, có newline cuối:

```powershell
# Get-Content tự bỏ BOM khi đọc, sau đó đổi CRLF thành LF
$text = (Get-Content $key -Raw).Replace("`r`n", "`n").Trim() + "`n"

# WriteAllText mặc định ghi UTF-8 không BOM
[IO.File]::WriteAllText($key, $text)

ssh-keygen -y -f $key
```

Cách này không cứu được file mất ký tự base64. Lúc đó phải copy lại từ máy gốc. Tốt nhất là copy **cả file** thay vì copy nội dung: qua USB, hoặc `scp` từ Windows nếu Mac đã bật Remote Login:

```powershell
# Kéo file key từ Mac sang, giữ nguyên từng byte
scp duy@macbook.local:~/.ssh/m4 $HOME\.ssh\m4
```

Copy xong vẫn chạy lại các lệnh `icacls` ở bẫy 1.

## Bẫy 4: `known_hosts` sau khi Rebuild server Hetzner

Bẫy này không liên quan tới private key nhưng hay xuất hiện cùng lúc. Trên Hetzner Cloud, **Rebuild** cài lại hệ điều hành và giữ nguyên IP. Hệ điều hành mới sinh host key mới. Máy Windows vẫn nhớ host key cũ của IP đó trong `~/.ssh/known_hosts`, nên `ssh` chặn ngay:

```
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
...
Offending ED25519 key in C:\\Users\\kd-mini/.ssh/known_hosts:3
Host key verification failed.
```

Cảnh báo này có lý do: nó cũng là dấu hiệu của tấn công man-in-the-middle. Khi bạn **biết chắc** vừa Rebuild server, xoá entry cũ:

```powershell
# Xoá mọi host key đã lưu cho IP này, bản cũ được giữ ở known_hosts.old
ssh-keygen -R 203.0.113.10

# Nếu bạn từng SSH bằng domain thì xoá luôn entry của domain
ssh-keygen -R server.example.com

# Server chạy SSH ở port khác 22 thì entry có dạng [IP]:port
ssh-keygen -R "[203.0.113.10]:2222"
```

Lần kết nối tiếp theo, `ssh` hỏi có tin host key mới không và in fingerprint. Muốn chắc chắn, mở web console của server trong trang Hetzner Cloud, chạy lệnh dưới rồi so với fingerprint `ssh` in ra:

```bash
# Chạy trên server, qua web console của Hetzner
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Khớp thì gõ `yes`.

## Checklist khi chuyển SSH key sang máy Windows

- Copy cả file key (USB hoặc `scp`), tránh copy-paste nội dung.
- `ssh-keygen -y -f <key>` in ra đúng public key.
- `icacls <key>` chỉ còn quyền cho user hiện tại (cùng lắm thêm `SYSTEM`, `Administrators`), không còn dòng `(I)`.
- Key không tên mặc định thì có `IdentityFile` (và `IdentitiesOnly yes`) trong `~/.ssh/config`.
- File `~/.ssh/config` cũng qua được bước `icacls`.
- Vừa Rebuild hoặc cài lại server thì chạy `ssh-keygen -R <IP>` và so fingerprint.
- Vẫn lỗi thì `ssh -v` và đọc dòng `Load key` hoặc `Offering public key`.

:::advanced
### Git có dùng cùng `ssh` với terminal không?

Chưa chắc. Git for Windows (kể cả bản cài qua Scoop) mặc định dùng `ssh.exe` đi kèm Git, không phải bản trong `C:\Windows\System32\OpenSSH`. Hai bản đọc chung `~/.ssh` nhưng không hoàn toàn giống nhau. Ví dụ bản đi kèm Git không dùng được key đã nạp vào service `ssh-agent` của Windows. Nên có lúc `git push` chạy mà `ssh` trong terminal lỗi, hoặc ngược lại.

Kiểm tra và ép Git dùng OpenSSH của Windows để hai bên giống nhau:

```powershell
# Xem lệnh ssh trong terminal là bản nào
Get-Command ssh

# Cho Git dùng OpenSSH của Windows
git config --global core.sshCommand "C:/Windows/System32/OpenSSH/ssh.exe"
```

Code trong WSL thì lại khác: WSL có `ssh` và `~/.ssh` riêng của Linux, ở đó `chmod 600` dùng như trên macOS.
:::

Nếu bạn cũng đang chuyển từ macOS sang Windows để code, phần còn lại của việc dựng máy (PowerShell 7, winget, Scoop, mise, WSL2) nằm trong bài [Từ macOS sang Windows 11](/blog/switching-from-macos-to-windows-11/).

Một lựa chọn khác là không copy key nào cả: tạo key mới trên máy Windows bằng `ssh-keygen -t ed25519`, thêm public key vào server và GitHub. Mỗi máy một key, khi bỏ máy nào thì chỉ cần thu hồi đúng key của máy đó.
