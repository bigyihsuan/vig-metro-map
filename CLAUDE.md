# CLAUDE.md

## Running npm, npx and node

`node_modules` is installed from WSL (Ubuntu), so it holds Linux native binaries
(e.g. `@rolldown/binding-linux-x64-gnu`). Windows-side npm cannot run them.

Run every `npm`, `npx` and `node` command through WSL, from the repo root, using PowerShell (do not use Git Bash):

```powershell
wsl -d Ubuntu --cd /mnt/d/Programming/GithubRepos/vig-metro-map -- bash -c ". ~/.nvm/nvm.sh && npm run build"
```

- Never run `npm`, `npx` or `node` on the Windows side (PowerShell or Git Bash),
  and never `npm install` / `npm ci` there: it would replace the Linux
  `node_modules` with Windows binaries.
- Node comes from nvm, which `~/.bashrc` loads only in interactive shells, so
  `bash -c` / `bash -lc` alone do not find `node`. Source `~/.nvm/nvm.sh` first.
- Common commands: `npm run build`, `npm run lint`, `npm run dev`.
- The dev server's port is forwarded to `localhost` on Windows. File watching
  uses polling (`vite.config.ts`) because inotify does not see changes on `/mnt/d`.

## Linefeeds

Use LF only.

## UI Testing

Do not attempt to test the UI through headless browsers, etc.
Let the human test and give feedback on the UI.

## Linting and Prettier

Do not run lint and Prettier checks. Those will run with the pre-commit hook.
