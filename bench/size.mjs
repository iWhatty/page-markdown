// Report both public entry points using the same browser build settings.
// The measured output includes dependencies. Per-input sizes exclude glue.
import { build } from "esbuild";
import { gzipSync } from "node:zlib";

const kb = bytes => (bytes / 1024).toFixed(1) + " KB";
for (const entry of ["index", "trial"]) {
  const result = await build({
    entryPoints: ["src/" + entry + ".js"], bundle: true, minify: true,
    format: "esm", platform: "browser", write: false, metafile: true,
    logLevel: "error",
  });
  const code = result.outputFiles[0].contents;
  const inputs = Object.values(result.metafile.outputs)[0].inputs;
  const totals = new Map();
  for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
    const path = file.replaceAll("\\", "/");
    if (entry === "index" && path === "src/trial.js" && bytesInOutput > 0) {
      throw new Error("Trial diagnostics leaked into the ordinary browser entry");
    }
    const dependency = path.split("node_modules/").at(-1);
    const name = path.includes("node_modules/")
      ? dependency.split("/").slice(0, dependency.startsWith("@") ? 2 : 1).join("/")
      : "page-markdown";
    totals.set(name, (totals.get(name) || 0) + bytesInOutput);
  }
  console.log(entry + ": minified " + kb(code.length) + ", gzip " + kb(gzipSync(code).length));
  for (const [name, bytes] of [...totals].sort((a, b) => b[1] - a[1])) {
    console.log("  " + kb(bytes).padStart(9) + "  " + name);
  }
}
