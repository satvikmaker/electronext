# Contributing

Bug reports and pull requests are welcome. For a new feature, please open an issue first: the template should stay small, and much belongs in a guide instead.

## Set up

You need Node.js 22.22.1 or later, and the npm version named in `package.json`. Another version may change the lockfile, which CI refuses.

```bash
npm install --global "$(node -p "require('./package.json').packageManager")"
npm install
npm run dev
```

[AGENTS.md](AGENTS.md) describes the structure of the app and the rules its code follows.

## The app is the template

`npm create electronext` copies the files of this repository. Lines that belong to an optional part stand between two comments, and are removed when someone leaves that part out:

```ts
// #region updater
import { startUpdater } from './features/updater.ts';
// #endregion
```

Lines between `#region electronext` and `#endregion` are only for this repository, and never copied. In Markdown the comments are `<!-- #region … -->`.

`packages/create-electronext/src/features.ts` lists which files and packages belong to each part. To try your change as a new project:

```bash
cd packages/create-electronext
npm install
npm run build
node bin.js /tmp/my-app --yes --blank
```

## Before you open a pull request

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

CI does the same on macOS, Windows and Linux, creates a project with every combination of parts, and tests those too.

## The website

```bash
cd website
npm install
npm run dev
```

`npm run build` also checks every link. The pictures come from the real app: build it, then run `npm run screenshots`.

The benchmarks are the unchanged output of the *Benchmark* workflow, in `website/src/data/`. Do not edit those files by hand.
