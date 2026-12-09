---
title: "Copying an SSH key from macOS to Windows 11: 4 OpenSSH traps"
seoTitle: "Copying an SSH key from macOS to Windows 11: 4 common errors"
description: "Copied your private key from a Mac to Windows 11 and SSH still says Permission denied? These are the 4 Windows OpenSSH traps: NTFS permissions, a non-default key name, a broken key file format and known_hosts after a server rebuild, with PowerShell commands to fix each one."
pubDate: 2026-12-10T00:30:00+07:00
category: devops
tags: [ssh, openssh, windows, powershell, macos]
---

:::tldr
- If you copy a private key from macOS to Windows and `ssh` still says `Permission denied (publickey)`, the key is almost always being **skipped silently**. Run `ssh -v` first to see why.
- **NTFS permissions** that are too broad are the most common cause. Windows has no `chmod 600`; use `icacls` to turn off inheritance and keep access for the current user only.
- A key with a **non-default name** (like `m4`) is never picked up on its own. Add an `IdentityFile` entry to `~/.ssh/config`.
- Copy-pasting the key text easily adds a **BOM, CRLF line endings or drops the final newline**. Check the file with `ssh-keygen -y -f <key>`.
- Rebuilding a Hetzner server keeps the IP but changes the host key, so remove the old entry with `ssh-keygen -R <IP>`.
:::

I copied my private key `m4` from my MacBook to a Windows 11 mini PC, dropped it into `C:\Users\kd-mini\.ssh\`, and tried to `ssh` into my Hetzner server. All I got was one line:

```
root@203.0.113.10: Permission denied (publickey).
```

The key was right, and the server already had the public key. The catch is that OpenSSH on Windows has a few requirements macOS does not, and when a key fails them, it **skips the key** and moves on as if nothing happened. The last line you see is just `Permission denied`.

This post walks through those 4 traps, most common first, each with commands to check and fix it. Everything runs in PowerShell 7 with the OpenSSH client built into Windows 11 (`C:\Windows\System32\OpenSSH\ssh.exe`).

## Run `ssh -v` before guessing

Don't fix things blindly. Add `-v` so `ssh` prints which keys it tries and why it drops them:

```powershell
# -v prints debug logs, use -vv or -vvv for more detail
ssh -v root@203.0.113.10
```

The lines worth reading:

| Log line | Meaning |
| --- | --- |
| `identity file C:\\Users\\kd-mini/.ssh/id_ed25519 type -1` | No key file at that path |
| `Load key "...": bad permissions` | Trap 1: NTFS permissions are too broad |
| `m4` never appears in the `identity file` list | Trap 2: `ssh` does not know `m4` exists |
| `Load key "...": invalid format` or `error in libcrypto` | Trap 3: the key file is malformed |
| `REMOTE HOST IDENTIFICATION HAS CHANGED` | Trap 4: the host key in `known_hosts` is stale |
| `Offering public key: ...` then `Server accepts key` | The key is fine; if it still fails, look at the server |

## Trap 1: NTFS permissions inherited too broadly

This is the one I hit most. The `-v` log shows something like:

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

On macOS, `chmod 600 ~/.ssh/m4` and you are done. Windows doesn't use Unix permission bits; it uses NTFS ACLs (Access Control Lists). A new file **inherits** the ACL of its folder. If anything along the way grants `Users`, `Authenticated Users` or `Everyone`, the key file carries those groups too.

Common ways to end up there:

- The file was moved (cut and paste) within the same drive. A move usually keeps the old location's ACL, for example from `C:\Temp` or a shared folder.
- The file sat in the root of another drive like `D:\` for a while. By default a drive root gives `Authenticated Users` modify access.
- The `.ssh` folder itself was created or edited by hand, so every new file inherits broad access.

OpenSSH on Windows only accepts a private key when its owner is the current user, `SYSTEM` or `Administrators`, and no other group has access to the file. Anything else and the key is ignored.

Look at the current ACL:

```powershell
$key = "$HOME\.ssh\m4"

# Show who has access; lines with (I) are inherited
icacls $key
```

Fix it with `icacls`:

```powershell
# Turn off inheritance and drop all inherited entries
icacls $key /inheritance:r

# Give only the current user full control, the Windows version of chmod 600
icacls $key /grant:r "${env:USERNAME}:(F)"

# Remove explicit entries (if any) for Users, Authenticated Users, Everyone.
# SIDs work on non-English Windows too
icacls $key /remove "*S-1-5-32-545" "*S-1-5-11" "*S-1-1-0"

# Check again: one line left, for your user
icacls $key
```

Two easy mistakes:

- Write `"${env:USERNAME}:(F)"` with braces. In `"$env:USERNAME:(F)"`, PowerShell treats the second `:` as part of the variable name and the string comes out wrong.
- If `icacls` shows another user as the owner (common after copying as Admin), change the owner first: `icacls $key /setowner "$env:USERNAME"`.

The same check applies to `~/.ssh/config`. There the message is `Bad owner or permissions on C:\\Users\\kd-mini/.ssh/config`, and the fix is the same with a different path.

## Trap 2: the key doesn't have a default name

Without `-i`, `ssh` only tries the default names in `~/.ssh`: `id_rsa`, `id_ecdsa`, `id_ecdsa_sk`, `id_ed25519`, `id_ed25519_sk`. My key is called `m4`, so `ssh` never touches it. The `-v` log lists the `id_*` files with `type -1` (missing) and says nothing about `m4`.

The quick fix is to pass the key every time:

```powershell
ssh -i $HOME\.ssh\m4 root@203.0.113.10
```

The tidy fix is an entry in `C:\Users\kd-mini\.ssh\config`:

```
# Hetzner server, "ssh hetzner" logs in
Host hetzner
    HostName 203.0.113.10
    User root
    IdentityFile ~/.ssh/m4
    # Only use the key above instead of trying every key
    IdentitiesOnly yes
```

`~` in the config file still points to `C:\Users\<user>` on Windows, so the syntax matches macOS. `IdentitiesOnly yes` is worth adding once you have several keys: servers usually drop the connection after a few failed attempts (`Too many authentication failures`), possibly before the right key gets its turn.

After that:

```powershell
ssh hetzner
```

## Trap 3: the key file breaks during copy-paste

If you open the key on the Mac, copy the text and paste it into Notepad or VS Code on Windows, the new file can differ from the original by a few invisible bytes. OpenSSH then reports `Load key "...": invalid format` or `error in libcrypto`, depending on the build.

With an ed25519 key and `ssh-keygen` from OpenSSH 9.6, each kind of damage gives this result:

| What happened to the file | Result |
| --- | --- |
| UTF-8 BOM (3 bytes `EF BB BF`) at the start | Fails |
| Saved as UTF-16 | Fails |
| CRLF line endings instead of LF | Fails |
| No newline after `-----END OPENSSH PRIVATE KEY-----` | Fails |
| Part of the base64 missing | Fails |
| base64 lines wrapped at a different width | Still loads |

BOM and UTF-16 usually come from Windows PowerShell 5.1: `>` and `Out-File` there write UTF-16 LE with a BOM by default. PowerShell 7 defaults to UTF-8 without a BOM, one more reason to use it.

The fastest check is to let `ssh-keygen` read the file:

```powershell
# Prints the public key if the file loads, an error otherwise
ssh-keygen -y -f $key
```

If the key has a passphrase, it asks for it first. The printed public key should match `m4.pub` on the Mac.

If it fails, look at the first bytes and the last byte:

```powershell
# First 3 bytes: EF BB BF is a UTF-8 BOM, FF FE is UTF-16 LE
Format-Hex -Path $key -Count 3

# The last byte should be 10 (LF). 45 (a "-") means the final newline is missing
[IO.File]::ReadAllBytes($key)[-1]

# True means the file uses CRLF
(Get-Content $key -Raw).Contains("`r")
```

Rewrite the file as UTF-8 without a BOM, with LF and a final newline:

```powershell
# Get-Content drops the BOM on read, then CRLF becomes LF
$text = (Get-Content $key -Raw).Replace("`r`n", "`n").Trim() + "`n"

# WriteAllText writes UTF-8 without a BOM by default
[IO.File]::WriteAllText($key, $text)

ssh-keygen -y -f $key
```

This can't rescue missing base64. Copy the key again from the original machine in that case. Better still, copy the **whole file** instead of its text: over USB, or with `scp` from Windows if Remote Login is on for the Mac:

```powershell
# Pull the key file from the Mac byte for byte
scp duy@macbook.local:~/.ssh/m4 $HOME\.ssh\m4
```

Then run the `icacls` commands from trap 1 again.

## Trap 4: `known_hosts` after a Hetzner rebuild

This one has nothing to do with the private key, but it often shows up at the same time. On Hetzner Cloud, **Rebuild** reinstalls the OS and keeps the IP. The new OS generates new host keys. Windows still remembers the old host key for that IP in `~/.ssh/known_hosts`, so `ssh` blocks the connection:

```
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
...
Offending ED25519 key in C:\\Users\\kd-mini/.ssh/known_hosts:3
Host key verification failed.
```

The warning exists for a reason: it is also what a man-in-the-middle attack looks like. When you **know** you just rebuilt the server, remove the old entry:

```powershell
# Remove every saved host key for this IP; the old file is kept as known_hosts.old
ssh-keygen -R 203.0.113.10

# If you also connected by domain name, remove that entry too
ssh-keygen -R server.example.com

# For SSH on a port other than 22, the entry looks like [IP]:port
ssh-keygen -R "[203.0.113.10]:2222"
```

On the next connection, `ssh` asks whether to trust the new host key and prints its fingerprint. To be sure, open the server's web console in Hetzner Cloud, run this and compare with the fingerprint `ssh` printed:

```bash
# Run on the server, through Hetzner's web console
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

If they match, type `yes`.

## Checklist for moving an SSH key to Windows

- Copy the whole key file (USB or `scp`), not its text.
- `ssh-keygen -y -f <key>` prints the right public key.
- `icacls <key>` shows only the current user (at most `SYSTEM` and `Administrators` as well) and no `(I)` lines.
- A key with a non-default name has `IdentityFile` (and `IdentitiesOnly yes`) in `~/.ssh/config`.
- `~/.ssh/config` passes the same `icacls` check.
- After rebuilding or reinstalling a server, run `ssh-keygen -R <IP>` and compare fingerprints.
- Still failing? Run `ssh -v` and read the `Load key` or `Offering public key` lines.

:::advanced
### Does Git use the same `ssh` as your terminal?

Not necessarily. Git for Windows (including the Scoop install) uses the `ssh.exe` bundled with Git by default, not the one in `C:\Windows\System32\OpenSSH`. Both read `~/.ssh`, but they are not identical. For example, the bundled one can't use keys loaded into the Windows `ssh-agent` service. So sometimes `git push` works while `ssh` in the terminal fails, or the other way around.

Check, and make Git use Windows OpenSSH so both behave the same:

```powershell
# See which ssh your terminal runs
Get-Command ssh

# Make Git use Windows OpenSSH
git config --global core.sshCommand "C:/Windows/System32/OpenSSH/ssh.exe"
```

Code inside WSL is a different story: WSL has its own Linux `ssh` and `~/.ssh`, where `chmod 600` works just like on macOS.
:::

If you are also moving from macOS to Windows for development, the rest of the setup (PowerShell 7, winget, Scoop, mise, WSL2) is in [From macOS to Windows 11](/en/blog/switching-from-macos-to-windows-11/).

Another option is not copying any key at all: create a new key on the Windows machine with `ssh-keygen -t ed25519` and add its public key to your servers and GitHub. One key per machine means that when you retire a machine, you revoke only its key.
