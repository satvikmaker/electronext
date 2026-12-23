---
title: Which Next.js features work
description: What a static export can do inside Electron, and what to use instead of the rest.
---

The finished app contains the output of `next build` with `output: 'export'`, and no server. Features that run at build time or in the browser work. Features that need a server do not.

## Works

- The App Router, layouts, nested routes, `next/link`, `useRouter`, `usePathname`
- Server Components. They render once, during the build
- Client Components, Suspense, `next/dynamic`
- CSS Modules, Tailwind CSS, `next/font`
- `next/image`, without optimization: the files are already on the disk
- Dynamic routes whose pages are known at build time, with `generateStaticParams()`

## Does not work, and what to do

| Next.js feature | In a desktop app |
| --- | --- |
| Server Actions | [A call](/electronext/guides/calls-and-events/). It has the same shape: an async function that runs in Node.js |
| Route handlers for your own page | A call |
| Cookies, headers, sessions | [Settings and secrets](/electronext/guides/settings-and-secrets/) |
| Dynamic routes with unknown ids, such as `/notes/[id]` | One page that reads the id from state or from the query: `/note/?id=12` |
| Rewrites, redirects, proxy (middleware) | `useRouter`, or `resolveFile` in `electron/core/static-files.ts` |
| Incremental static regeneration, Cache Components | `useQuery` with an event |

The complete list is in the [Next.js documentation](https://nextjs.org/docs/app/guides/static-exports#unsupported-features). `next dev` reports most of these as errors, so you find out early.

## Talking to a server

A page can `fetch` an API once its address is in the Content Security Policy, in `electron/core/protocol.ts`:

```ts
`connect-src 'self' https://api.example.com`,
```

The policy is not applied during `npm run dev`, so try this with `npm run build && npm start`.

The API has to allow the origin `app://local`. If you cannot change it, or if the request needs a secret, make it in the main process. There are no cross-origin rules there, and the token stays out of the page.

## Why not run the Next.js server inside the app?

It is possible, and some templates do it. It means shipping the server and its dependencies, waiting for it to start, and opening a port that every other program on the machine can reach. A call does the same job without any of that.
