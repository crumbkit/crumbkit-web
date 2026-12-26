# crumbkit-web

The browser owners that crumbkit's web front ends share. Each front end used
to keep its own copy of these modules. The package is `@crumbkit/web`.

Each effect a page has, such as calling the network, reading the time or
writing to storage, has one owning module here, so an app's own code holds
none of their calls.

`@crumbkit/web` is the half of crumbkit's front-end code that reaches the
browser. [crumbkit-ui](https://github.com/crumbkit/crumbkit-ui) holds the
other half, `@crumbkit/ui`: the headless address, table and accessibility
helpers, the React hooks over them and the kubb preset that generates zod
schemas. `@crumbkit/ui` stores nothing and calls no network. Neither package
needs the other.

## Install

The package is not on the npm registry. A consumer installs a release tag
from GitHub, and its lockfile records the tag's commit:

```sh
pnpm add github:crumbkit/crumbkit-web#v0.1.1
```

Release tags are named `v<version>`, such as `v0.1.0`, and a tag never
moves. The tag carries the built ESM and type declarations in `dist/`, so
the install runs no build and no script, and needs no `allowBuilds` entry.

zod 4.6.7 or later is a peer dependency, and the `query` subpath also needs
`@tanstack/react-query` 5.108.7 or later. The app installs both, so the
page holds one copy of each.

## Subpaths

| Import                    | What it holds                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@crumbkit/web/zod`       | `z`, with `z.config({ jitless: true })` applied before any schema is built, so zod never compiles a parser with `new Function` and a Content-Security-Policy without `'unsafe-eval'` reports nothing.                           |
| `@crumbkit/web/fetch`     | `request(path, schema, options)`, `ApiError` and `ApiFailure`. `request` sends same-origin credentials, asks for JSON, gives up after 10 seconds unless `options.deadline` says otherwise, and parses the answer with `schema`. |
| `@crumbkit/web/failure`   | `FailureDocument`, crumbkit's failure document schema with its `Recovery` steps and `Label`s, which also reads an RFC 9457 problem document that carries a `code`, and `describeFailure`.                                       |
| `@crumbkit/web/query`     | `makeQueryClient`: answers stay fresh for 30 seconds, and only a network failure is retried, at most twice.                                                                                                                     |
| `@crumbkit/web/clock`     | `now`, `after`, `every` and `nextFrame`, each of which returns a function that cancels it, and `fakeClock` and `installClock` for tests.                                                                                        |
| `@crumbkit/web/clipboard` | `copyText`, which rejects when the browser offers no clipboard or refuses the write.                                                                                                                                            |
| `@crumbkit/web/storage`   | `store(key, schema, area)`: a typed value under one key in `localStorage` or `sessionStorage`, read through its schema, which falls back to memory for the visit when the browser refuses storage.                              |

Only `./zod` has side effects; every other subpath can be tree-shaken.

## Requests

`send(path, options)` is the one place the package calls `fetch`. It returns
the `Response` of a 2xx answer, and the caller reads its body in one line:

```ts
const html = await (await send("/page")).text();
const bytes = new Uint8Array(await (await send("/pictures/1")).arrayBuffer());
const lines = (await send("/runs", { method: "POST", body, deadline: "none", signal })).body;
await send("/runs/1/cancel", { method: "POST" }); // a 204 with no body
```

`request(path, schema, options)` sends through `send`, asks for JSON and
returns the body parsed with `schema`.

- **Paths.** `path` starts with one `/`, such as `/api/things`, and resolves
  against the page's own origin. A full URL, a path that starts with `//` or
  `/\`, and any path that would reach another origin are refused with a
  TypeError before anything is sent.
- **Credentials and redirects.** Credentials are always `same-origin`. A
  redirect is never followed: the browser refuses it, and it fails as
  `network`.
- **Deadline.** A request gives up after 10 seconds. `deadline` takes another
  number of milliseconds, or `"none"` for a request that lasts as long as the
  caller's `signal` lets it, such as a stream. Any other value is refused
  with a RangeError.

### Failures

`send` and `request` reject with an `ApiError` whose `failure` is one of:

- `{ kind: "status", status, problem }`: the server refused the request.
  `problem` is its parsed failure or problem document, or null when the body
  held none.
- `{ kind: "network" }`: nothing answered, the connection broke, or the server
  answered with a redirect.
- `{ kind: "deadline", ms }`: no answer came within `ms` milliseconds.
- `{ kind: "malformed", issues }`, from `request` alone: the answer was not
  JSON, or did not match the schema.

When the caller's own `signal` aborts the request, the promise rejects with
the signal's reason, so TanStack Query sees its cancel.

The deadline and the caller's signal also cover the body. When a caller of
`send` reads a body that fails part-way, the read rejects with the
deadline's `TimeoutError` (a `DOMException`), the caller's abort reason, or a
`TypeError` when the connection broke. It is no `ApiError`, so the caller
words it. `request` turns the same faults into `deadline` and `network`.

`describeFailure(error)` words each failure for a person, and takes an app's
own words for any case:

```ts
import { describeFailure } from "@crumbkit/web/failure";

describeFailure(error, { network: "The shelf server did not answer. Start it again." });
```

## Schemas

zod reads `jitless` when a schema is built. Build every schema after
`@crumbkit/web/zod` has been imported: import `z` from it, or from an app
module that imports it first. A module that imports bare `zod` and builds
schemas before that, such as a generated file, builds compiled parsers and
makes zod probe for `new Function`.

## Example

```ts
import { request } from "@crumbkit/web/fetch";
import { store } from "@crumbkit/web/storage";
import { z } from "@crumbkit/web/zod";

const Shelf = z.object({ name: z.string(), books: z.number().int() });

const shelf = await request("/api/shelves/1", Shelf, { signal });

const theme = store("shelf.theme", z.enum(["light", "dark"]), "local");
theme.write("dark"); // false when the browser kept it only in memory
```

## Storage

`store` writes a value as JSON. It reads a value that was stored as bare
text, as an app may have stored it before it used `store`, as that text when
the JSON reading fails the schema. Each app keeps its own keys and moves its
own old keys.

## The canary

- `.github/workflows/canary.yml` runs once a week and by hand. It runs
  `src/document.test.ts` against the failure schema of crumbkit's newest
  release tag and of its main branch. `scripts/canary-revision.sh` finds
  the commit of each, `scripts/copy-crumbkit-schema.sh` copies that
  commit's schema over the copy in `schemas/`, and `pnpm run schemas`
  generates the zod schema from it. The job commits nothing.
- No ruleset requires the canary's checks, and the compliance report does
  not read them. On main, a failed run opens or comments on the issue
  "Canary: crumbkit-web against the newest crumbkit". It says which
  revision failed and why: no commit was found, the dependencies did not
  install, the schema could not be copied, kubb could not generate the zod
  schema, the job left no result, or the tests failed. A test failure
  includes the fields that depart.
- A pull request that changes the workflow or one of its scripts runs it
  too, without the issue.

## Licence

crumbkit-web is licensed under either of the [MIT licence](LICENSE-MIT) or
the [Apache License 2.0](LICENSE-APACHE), at your option.
