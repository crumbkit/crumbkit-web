#!/bin/sh
# Copies the JSON Schema of crumbkit's failure document into
# schemas/crumbkit-failure-v1.json, from a tag of a crumbkit/crumbkit
# checkout, and records the tag's commit beside it in
# schemas/crumbkit-commit. kubb.config.ts generates a zod schema from the
# copy, and src/document.test.ts checks FailureDocument against it.
#
# Usage: scripts/copy-crumbkit-schema.sh <crumbkit checkout> <tag>
#
# A crumbkit release does not update the copy. Run the script again with
# the new tag, then `pnpm run schemas` and `pnpm run test`.
set -eu

if [ "$#" -ne 2 ]; then
  echo "usage: scripts/copy-crumbkit-schema.sh <crumbkit checkout> <tag>" >&2
  exit 2
fi
checkout=$1
commit=$(git -C "$checkout" rev-parse --verify "$2^{commit}")
target="$(dirname "$0")/../schemas"

git -C "$checkout" show "$commit:crates/crumbkit/schemas/failure-v1.json" >"$target/crumbkit-failure-v1.json"
echo "$commit" >"$target/crumbkit-commit"
