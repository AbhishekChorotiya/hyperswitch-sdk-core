# Contributing

1. Install Node 26 and pnpm 12 (or let pnpm download them: both are pinned in `package.json`).
2. `pnpm install`, then `pnpm build` and `pnpm check`.
3. Follow [AGENTS.md](./AGENTS.md) and the design docs.
4. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (checked by a git hook).
5. If your change affects a published package, run `pnpm changeset` and commit the generated file.

## Developing with the web SDK

Clone [`hyperswitch-web-sdk`](https://github.com/AbhishekChorotiya/hyperswitch-web-sdk) next to this repo and run `pnpm link:core` there. The web SDK then uses your local core packages.
