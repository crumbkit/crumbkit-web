import { wireTypes } from "@crumbkit/ui/kubb";
import { defineConfig } from "kubb";

// `pnpm run schemas` writes the zod schema of crumbkit's failure document
// under src/api/generated/failure/, from the copy of crumbkit's published
// JSON Schema in schemas/. `pnpm run schemas --check` writes nothing and
// fails when a generated file is edited, missing or left over. The
// generated files are test code: src/document.test.ts checks
// FailureDocument against them, and tsconfig.build.json leaves them out of
// dist/.
export default defineConfig([
  wireTypes({
    schema: "schemas/crumbkit-failure-v1.json",
    root: "Failure",
    // Kubb deletes every other file in this folder.
    output: "src/api/generated/failure",
    importPath: "../../../zod.ts",
  }),
]);
