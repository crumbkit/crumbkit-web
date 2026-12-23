import { z } from "zod";

// zod compiles fast parsers with `new Function` when the page allows it, and
// its probe for that permission breaks a Content-Security-Policy without
// 'unsafe-eval' (EMB-6). zod reads the setting when a schema is built, so
// every module that builds a schema imports zod from here, or from an app
// module that imports this one first.
z.config({ jitless: true });

export { z };
