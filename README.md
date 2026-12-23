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
pnpm add github:crumbkit/crumbkit-web#v0.1.0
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
| `@crumbkit/web/zod`       | `z`, with `z.config({ jitless: true })` applied before any schema is built, so zod never compiles a parser with `new Function` and a Content-Security-Policy without `'unsafe-eval'` reports nothing. Also `isOwnSchema`.       |
| `@crumbkit/web/fetch`     | `request(path, schema, options)`, `ApiError` and `ApiFailure`. `request` sends same-origin credentials, asks for JSON, gives up after 10 seconds unless `options.deadline` says otherwise, and parses the answer with `schema`. |
| `@crumbkit/web/failure`   | `FailureDocument`, crumbkit's failure document schema with its `Recovery` steps and `Label`s, which also reads an RFC 9457 problem document that carries a `code`, and `describeFailure`.                                       |
| `@crumbkit/web/query`     | `makeQueryClient`: answers stay fresh for 30 seconds, and only a network failure is retried, at most twice.                                                                                                                     |
| `@crumbkit/web/clock`     | `now`, `after`, `every` and `nextFrame`, each of which returns a function that cancels it, and `fakeClock` and `installClock` for tests.                                                                                        |
| `@crumbkit/web/clipboard` | `copyText`, which rejects when the browser offers no clipboard or refuses the write.                                                                                                                                            |
| `@crumbkit/web/storage`   | `store(key, schema, area)`: a typed value under one key in `localStorage` or `sessionStorage`, read through its schema, which falls back to memory for the visit when the browser refuses storage.                              |

Only `./zod` has side effects; every other subpath can be tree-shaken.

## Failures

`request` rejects with an `ApiError` whose `failure` is one of:

- `{ kind: "status", status, problem }`: the server refused the request.
  `problem` is its parsed failure or problem document, or null when the body
  held none.
- `{ kind: "network" }`: nothing answered, or the connection broke.
- `{ kind: "deadline", ms }`: no whole answer came within `ms` milliseconds.
- `{ kind: "malformed", issues }`: the answer was not JSON, or did not match
  the schema.

When the caller's own `signal` aborts the request, `request` rejects with the
signal's reason, so TanStack Query sees its cancel. `describeFailure(error)`
words each failure for a person, and takes an app's own words for any case:

```ts
import { describeFailure } from "@crumbkit/web/failure";

describeFailure(error, { network: "The shelf server did not answer. Start it again." });
```

## One copy of zod

zod 4.6.7 keeps its configuration on the global object, so `jitless` applies
to every copy of zod on the page. A second copy still doubles the code a page
loads, and its schemas may differ from the ones this package reads. So
`request` refuses a schema that another copy of zod built, with a TypeError,
before it sends anything, and an app's tests find the second copy. Build
every schema with the `z` of `@crumbkit/web/zod`, or with an app module that
re-exports it.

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

## Licence

crumbkit-web is licensed under either of the [MIT licence](LICENSE-MIT) or
the [Apache License 2.0](LICENSE-APACHE), at your option.
