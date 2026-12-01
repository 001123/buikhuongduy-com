---
title: "From macOS to Windows 11: notes on rebuilding my dev machine"
seoTitle: "Switching from macOS to Windows 11 for development"
description: "I had a spare mini PC and wanted to try moving from macOS to Windows 11 for my daily work. This is how I rebuilt my dev setup: PowerShell 7, splitting work between winget, Scoop and mise, coding in WSL2, fixing PATH, configuring Git, and shipping iOS without a Mac."
pubDate: 2026-12-01T22:00:00+07:00
tags: [windows, wsl, tooling, macos]
---

:::tldr
- New machine: a mini PC with an AMD Ryzen 7 8745HS, 64GB RAM, a 512GB SSD and Windows 11. Free tools first.
- First step: install **PowerShell 7** with winget. The built-in 5.1 is old.
- Homebrew's job is split in two: **winget** for GUI apps and anything that needs Admin, **Scoop** for command-line tools.
- Per-project runtimes (Node, Bun) go through **mise** instead of nvm. pnpm on Windows is the exception and uses its official install script.
- Most coding happens in **WSL2 Ubuntu**, in `~/code`, not under `/mnt/c`.
- iOS still ships without a Mac: Simple OTP builds for iOS on **GitHub Actions**, and Android builds locally.
:::

I have always coded on macOS. I also had a mini PC sitting idle, so I wanted to see what day-to-day coding on Windows is like. The machine has an AMD Ryzen 7 8745HS (Radeon 780M iGPU), 64GB RAM and a 512GB SSD, running Windows 11.

I do front-end and full-stack work, so I need Node, Docker and Android on the machine, and I still have to ship an iOS app. These are my notes on what I installed and configured, in the order I did it. Almost everything here is free.

## First: PowerShell 7

Windows 11 ships with Windows PowerShell 5.1. It is old, and a lot of newer scripts and docs assume PowerShell 7. So the first command I ran was:

```powershell
winget install --id Microsoft.PowerShell --source winget
```

Open `pwsh` and run `$PSVersionTable.PSVersion` to confirm it is 7.x. Then in Windows Terminal, go to Settings, Startup, and set the default profile to **PowerShell** (version 7, not "Windows PowerShell"). If you mostly code in WSL, Ubuntu works as the default too.

## What replaces Homebrew?

No single tool. I use three, each with one job:

| Situation | Tool | Why |
| --- | --- | --- |
| GUI apps: VS Code, Chrome, Docker Desktop, PowerToys | winget | Official installers, Start menu entries, services, auto-update |
| System-level installs: VC++ Redist, PowerShell 7 | winget | Writes to the system and needs Admin |
| CLI tools where one version is enough: git, ripgrep, fzf, jq, gh | Scoop | No Admin, clean PATH, clean uninstall |
| Terminal fonts with icons | Scoop | The `nerd-fonts` bucket, one command |
| Runtimes pinned per project: Node, Bun, Python | mise | Versions live in `mise.toml` and switch when you `cd` |

Short version: GUI or Admin means winget, a single-version CLI tool means Scoop, a per-project version means mise. Install each tool with exactly one of them, or you end up with two copies on PATH and no idea which one runs.

## Scoop for command-line tools

[Scoop](https://scoop.sh/) is the closest thing to Homebrew I found. Everything goes into `~\scoop` for your user, with no UAC prompt. Scoop uses shims, so only one folder, `~\scoop\shims`, lands on PATH. `scoop uninstall` removes an app completely, with nothing left in the registry.

Install it from a normal (non-Admin) PowerShell 7 window:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression
scoop install git          # Scoop needs git to add buckets
scoop bucket add extras
scoop bucket add nerd-fonts
```

Scoop only ships with the `main` bucket. Many packages live in `extras` or `nerd-fonts`, and installing them before adding the bucket fails with `Couldn't find manifest`.

The packages I installed:

```powershell
scoop install aria2 7zip gsudo ripgrep fd fzf bat jq delta starship zoxide gh lazygit less
scoop install nerd-fonts/FiraCode-NF
```

`gsudo` stands in for the `sudo` my fingers still type. `aria2` makes Scoop download in parallel, but prints `WARN Scoop uses 'aria2c'` on every install. It is not an error; turn it off with `scoop config aria2-warning-enabled false`.

For the font I use Fira Code as a Nerd Font, which gives ligatures plus icons for starship and lazygit. In VS Code, set `"editor.fontFamily": "FiraCode Nerd Font, Fira Code, Consolas, monospace"` and `"editor.fontLigatures": true`. The font is installed on the Windows side, so VS Code uses it for WSL projects as well.

After installing Rust-based tools, Scoop often suggests `extras/vcredist2022`. That is the Visual C++ Runtime. Since it is a system runtime, I let winget handle it:

```powershell
winget install --id Microsoft.VCRedist.2015+.x64 -e
```

## winget for GUI apps

winget comes with Windows 11. My app list:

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

`-e` matches the exact ID so you do not install a similarly named package. Bruno replaces Postman: it is free and saves requests as files in the repo. Git already came from Scoop, so I skip `Git.Git` in winget.

## mise instead of nvm

[mise](https://mise.jdx.dev/) manages Node, Bun, Python and friends per project. It reads `mise.toml`, and also picks up the `.nvmrc` or `.node-version` files older repos already have.

```powershell
irm https://mise.run/powershell | iex
```

Then add this line to `$PROFILE` (open it with `notepad $PROFILE`):

```powershell
(&mise activate pwsh) | Out-String | Invoke-Expression
```

Try it:

```powershell
mise use -g node@lts       # machine-wide default
mise use -g bun@latest     # Bun goes through mise too
mise doctor
```

**pnpm is the exception.** On Windows I installed pnpm with the official script, `irm https://get.pnpm.io/ps1 | iex`, not with mise. The script sets `PNPM_HOME` and adds it to PATH, so `pnpm add -g` works right away. Per-project pnpm versions are already handled by the `packageManager` field in `package.json`, and `pnpm self-update` handles upgrades. Installing it through mise as well would leave two copies.

Bun is different. It does not switch versions per project on its own, so mise pins it in `mise.toml`.

When a JS CLI's docs say `npm install -g`, I use `pnpm add -g` instead. pnpm's shared store saves SSD space, and every global tool ends up in one place under `PNPM_HOME`.

## Coding in WSL2

The actual coding happens in WSL2 Ubuntu:

```powershell
wsl --install -d Ubuntu
```

Repos live in `~/code` inside Linux, not under `/mnt/c`. WSL is much slower reading and writing the C drive than its own disk, and you notice it in `pnpm install` and dev servers.

Inside WSL I use mise too, this time for both Node and pnpm:

```bash
curl https://mise.run | sh
echo 'eval "$(~/.local/bin/mise activate bash)"' >> ~/.bashrc
mise use -g node@lts pnpm@latest
```

Install the WSL extension in VS Code, then run `code .` from the Ubuntu terminal to open a project. Docker Desktop runs with the WSL2 backend.

Working in WSL also avoids a trap: Windows file names are case-insensitive. `import "./Button"` pointing at `button.tsx` works on Windows and then breaks on a Linux CI runner. If you need a rename that only changes case, use `git mv button.tsx Button.tsx`.

## "Command not found" after installing

You install a tool, type its name, and the shell cannot find it, because its folder is not on your user PATH yet.

The native Claude Code install goes to `%USERPROFILE%\.local\bin`, which is not on PATH by default. mise lives there too, so one change fixes both:

```powershell
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:USERPROFILE\.local\bin", "User")
```

`mise doctor` then complained that `mise shims are not on PATH`. Adding the shims folder lets VS Code and other apps (not only terminals that ran `mise activate`) see mise's Node:

```powershell
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:LOCALAPPDATA\mise\shims", "User")
```

Close every terminal and VS Code window afterwards. Running apps keep the old PATH. To see where a command comes from: `Get-Command node`.

:::advanced
## Two Gits, two config files

Git in WSL and Git for Windows are separate installs with separate `~/.gitconfig` files. If you use both, configure both. The difference that matters is `core.autocrlf`:

```bash
# In WSL, where most code lives
git config --global init.defaultBranch main
git config --global core.autocrlf input
```

```powershell
# Git for Windows, only for repos on the Windows drive
git config --global init.defaultBranch main
git config --global core.autocrlf true
```

`input` keeps LF on checkout and always commits LF, which is right for code in WSL. `true` converts to CRLF on checkout and back to LF on commit, which only suits repos on the Windows drive. The safest option is a per-repo `.gitattributes`:

```
* text=auto eol=lf
```

I generated my SSH key inside WSL with `ssh-keygen -t ed25519` and added the public key to GitHub.

## Keeping WSL in check on a 512GB SSD

512GB is not much once Docker, the Android emulator and a few `node_modules` folders move in. My `%UserProfile%\.wslconfig`:

```ini
[wsl2]
memory=24GB
processors=8

[experimental]
sparseVhd=true
```

`sparseVhd` lets WSL's virtual disk give space back when files inside it are deleted. I also run `docker system prune` now and then, and `scoop cleanup *` to remove old versions.

## Rebuilding faster next time

Both Scoop and winget can export what you installed:

```powershell
scoop export > scoopfile.json
winget export -o winget.json
```

On a new machine, run `scoop import scoopfile.json` and `winget import -i winget.json`. Keep both files in a dotfiles repo.
:::

## Shortcuts and Mac habits

| Mac | Windows |
| --- | --- |
| Cmd | Ctrl |
| Spotlight | Win, or PowerToys Run (Alt+Space) |
| Mission Control | Win+Tab |
| Cmd+Shift+4 | Win+Shift+S |
| Cmd+Tab | Alt+Tab |
| Lock screen | Win+L |

PowerToys (free) covers a lot of Mac habits: Keyboard Manager for remapping keys, PowerToys Run in place of Spotlight, FancyZones for window layouts. File History or a cloud sync folder takes over from Time Machine.

A few system chores I did as well: turned on Device Encryption and stored the recovery key somewhere other than this machine, turned off ads and suggestions in Start, and installed chipset and GPU drivers from AMD so the 780M iGPU runs reliably.

## Building iOS from Windows

My app [Simple OTP](https://apps.apple.com/us/app/simple-otp/id6816673973) is on the App Store, and Xcode only runs on macOS.

The iOS build for Simple OTP already ran on GitHub Actions, so a macOS runner does the build and upload. I test on a real iPhone with Expo Go or TestFlight. Android builds locally in Android Studio, and 64GB of RAM runs the emulator comfortably.

If you want to code on Windows and still ship iOS, set up the iOS build in CI first so you do not depend on a Mac.

## Wrapping up

With winget, Scoop and mise each given a clear job, and code moved into WSL2, everything I do day to day works on Windows: web, Node, Docker, Android, and iOS releases through CI. The easy places to trip are PATH and the two Git installs, so those are written down above for next time.
