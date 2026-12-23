# Working on crumbkit-web

crumbkit-web is one package, `@crumbkit/web`, with no pnpm workspace,
because consumers install it from a git tag, which cannot resolve
`workspace:*`. Each module in `src/` owns one browser effect, and
`src/owners.test.ts` and Biome keep each effect's calls in its owner. The
rules are typescript-standards' base profile
([typescript-standards.toml](typescript-standards.toml)).

Before every push, run `pnpm run fix` and the `pnpm` steps of the `lane` job
in [.github/workflows/ci.yml](.github/workflows/ci.yml).

- Write the test first, named as a sentence (BASE-18, BASE-24).
- Pin every dependency to an exact version (BASE-13).
- Commit the `dist/` that `pnpm run build` writes with each source change.
  The `bundle` step fails when `dist/` differs from a fresh build.
- Add no install-time script, such as `postinstall` or `prepare`.
- A new subpath needs an `exports` entry in `package.json`, a file in
  `tsconfig.build.json` and a `knip.json` entry.

Releases follow [RELEASING.md](RELEASING.md).

## Writing

Use plain declarative sentences with a named subject, and no "not X but
Y", fragments, metaphors or flourishes. A stated limit says what it
counts and what happens when it is hit. Commit messages describe changed
behaviour.
