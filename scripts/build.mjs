import { build } from "esbuild";
import { cp, mkdir, readdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/ui", { recursive: true });
const node = { bundle: true, platform: "node", format: "cjs", external: ["electron"], minify: true, legalComments: "none" };
await build({ ...node, entryPoints: ["src/main.ts"], outfile: "dist/main.js" });
await build({ ...node, entryPoints: ["src/preload.ts"], outfile: "dist/preload.js" });
await build({ bundle: true, entryPoints: ["src/ui/app.ts"], minify: true, outfile: "dist/ui/app.js" });
const tests = (await readdir("test")).filter((f) => f.endsWith(".ts"));
await build({ ...node, entryPoints: tests.map((f) => `test/${f}`), outdir: "dist/test" });
for (const file of ["index.html", "style.css"]) await cp(`src/ui/${file}`, `dist/ui/${file}`);
await cp("build/icon.png", "dist/ui/icon.png");
