# Changelog

This file records the notable changes to `@crumbkit/web`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1]

### Changed

- `FailureDocument` keeps the `schema`, `causes`, `key`, `index`,
  `related`, `sentence` and `url` fields of crumbkit's failure document,
  which 0.1.0 dropped. A related diagnostic that it cannot read is dropped
  and the others are kept, at every level. When one of these fields has a
  value of the wrong type, the field is dropped and the rest of the
  document still reads.
- `@crumbkit/web/failure` offers `Related`, the schema and type of a
  related diagnostic.

## [0.1.0]

### Added

- `@crumbkit/web/zod`: `z` with jitless parsing turned on.
- `@crumbkit/web/fetch`: `send`, which returns the response of a successful
  answer, `request`, which parses a JSON answer, `ApiError` and
  `ApiFailure`, with same-origin credentials, no redirects, paths on the
  page's own origin only, and a 10-second deadline that a caller can change
  or turn off.
- `@crumbkit/web/failure`: crumbkit's failure document schema and
  `describeFailure`.
- `@crumbkit/web/query`: `makeQueryClient`.
- `@crumbkit/web/clock`: `now`, `after`, `every`, `nextFrame`, `fakeClock`
  and `installClock`.
- `@crumbkit/web/clipboard`: `copyText`.
- `@crumbkit/web/storage`: `store`.

[0.1.1]: https://github.com/crumbkit/crumbkit-web/releases/tag/v0.1.1
[0.1.0]: https://github.com/crumbkit/crumbkit-web/releases/tag/v0.1.0
