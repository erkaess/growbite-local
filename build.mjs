import { build, context } from "esbuild";
import { cp, mkdir } from "node:fs/promises";
await mkdir("dist", { recursive: true });
await cp("index.html", "dist/index.html");
await cp("public/_headers", "dist/_headers");
const options = {
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: !process.argv.includes("--watch"),
  outdir: "dist",
  entryNames: "app",
  loader: { ".js": "jsx" },
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
};
if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: "dist", host: "127.0.0.1", port: 5173 });
  console.log("Growbite local: http://127.0.0.1:" + port);
} else await build(options);
