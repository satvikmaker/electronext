# create-electronext

Create a desktop app with Next.js and Electron.

```bash
npm create electronext@latest
```

![The notes app that a new project contains](https://raw.githubusercontent.com/satvikmaker/electronext/master/website/public/notes-light.png)

You get an app that already works, and all of its code:

- typed calls between the page and the system, checked by the compiler and again while the app runs
- a sandboxed page, with a test for everything it must not be able to do
- windows, settings, secrets, menus, deep links and a command palette
- SQLite with migrations and full-text search, without anything to compile
- updates and installers for macOS, Windows and Linux
- unit tests, and tests that drive the real app

## Options

```bash
npm create electronext@latest my-app -- --yes --blank
```

| Option | Effect |
| --- | --- |
| `--name <name>` | Name of the app |
| `--id <id>` | Bundle id, such as `com.example.my-app` |
| `--repo <owner/name>` | GitHub repository for releases and updates |
| `--blank` | Start without the notes example |
| `--no-updater` | Leave out auto-updates |
| `--no-storybook` | Leave out Storybook |
| `--no-install` | Do not install the dependencies |
| `--no-git` | Do not create a git repository |
| `-y`, `--yes` | Accept the defaults and ask nothing |

Needs Node.js 22.22.1 or later.

[Documentation](https://satvikmaker.github.io/electronext/) · [Repository](https://github.com/satvikmaker/electronext) · [MIT licence](https://github.com/satvikmaker/electronext/blob/master/LICENSE)
