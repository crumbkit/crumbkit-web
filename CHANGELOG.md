# Changelog

This file records the notable changes to `@crumbkit/web`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0]

### Added

- `@crumbkit/web/zod`: `z` with jitless parsing turned on, and
  `isOwnSchema`.
- `@crumbkit/web/fetch`: `request`, `ApiError` and `ApiFailure`, with a
  10-second deadline and same-origin credentials.
- `@crumbkit/web/failure`: crumbkit's failure document schema and
  `describeFailure`.
- `@crumbkit/web/query`: `makeQueryClient`.
- `@crumbkit/web/clock`: `now`, `after`, `every`, `nextFrame`, `fakeClock`
  and `installClock`.
- `@crumbkit/web/clipboard`: `copyText`.
- `@crumbkit/web/storage`: `store`.

[0.1.0]: https://github.com/crumbkit/crumbkit-web/releases/tag/v0.1.0
