import { build } from "esbuild";
import fs from "node:fs";
import { logo } from "../assets/brand.mjs";
const read = (p) => fs.readFileSync(p, "utf8");
const source = await build({
  entryPoints: ["worker/ui.js"],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
});
const data = {
  logo,
  app: source.outputFiles[0].text,
  html: read("worker/page.html"),
  css: read("worker/style.css"),
  licenses: ["NOTICE", "LICENSE", "CHESS-LICENSE"]
    .map((x) => read("assets/" + x))
    .join("\n"),
  images: Object.fromEntries(
    fs
      .readdirSync("assets")
      .filter((x) => /png$|webp$|woff2$/.test(x))
      .map((x) => [x, fs.readFileSync("assets/" + x).toString("base64")]),
  ),
};
await build({
  entryPoints: ["worker/index.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "dist/server/index.js",
  define: { ASSETS: JSON.stringify(data) },
});
