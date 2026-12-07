# Contributing

1. Install Node 26 and pnpm 12 (or let pnpm download them: both are pinned in `package.json`).
2. `pnpm install`, then `pnpm build` and `pnpm check`.
3. Follow [AGENTS.md](./AGENTS.md) and the design docs.
4. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (checked by a git hook).

## How core is used

Core is not published. The web and React Native SDKs include this repo as a git submodule at `core/` and build it from source. After every push to `main`, `bump-consumers` opens a PR in each of those repos that moves the submodule to the new commit; their CI tests it.

To change core and web together, work inside the web repo's `core/` folder (a normal checkout of this repo): commit and push core first, then commit the new submodule pointer in web.
