import { copyFile } from "node:fs/promises";
import { build } from "esbuild";
await copyFile(
  "node_modules/@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-normal.woff2",
  "public/greeting.woff2",
);
await build({
  entryPoints: ["src/app.jsx"],
  bundle: true,
  external: ["/inter.woff2", "/greeting.woff2"],
  minify: true,
  outfile: "public/app.js",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "eof",
});
