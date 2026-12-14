// Run with one trusted tarball. Installing disables lifecycle scripts, but
// the examples execute the installed library. Never run on untrusted input.
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const archive = process.argv[2];
if (process.argv.length !== 3 || !archive.endsWith(".tgz")) {
  throw Error("Usage: node test/consumer/run.mjs <trusted-package.tgz>");
}
const bytes = readFileSync(archive);
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "page-markdown-consumer-"));
try {
  writeFileSync(join(cwd, "candidate.tgz"), bytes);
  writeFileSync(join(cwd, "package.json"), JSON.stringify({
    name: "consumer-example", private: true, type: "module", packageManager: pkg.packageManager,
    dependencies: {
      "page-markdown": "file:./candidate.tgz",
      linkedom: pkg.devDependencies.linkedom,
      typescript: pkg.devDependencies.typescript,
    },
  }));
  for (const name of ["browser.mts", "saved.mts", "check.mjs"]) {
    copyFileSync(new URL(name, import.meta.url), join(cwd, name));
  }
  const options = { cwd, stdio: "inherit" };
  // Only this constant command goes through the shell for Windows corepack.cmd.
  execSync("corepack pnpm --ignore-workspace install --ignore-scripts --no-frozen-lockfile --reporter=silent", options);
  const tsc = ["node_modules/typescript/bin/tsc", "--strict", "--target", "ES2022"];
  execFileSync(process.execPath, [...tsc, "--module", "ESNext", "--moduleResolution", "Bundler", "browser.mts"], options);
  // linkedom declarations conflict with lib.dom. Keep strict declaration
  // checking enabled on the independent browser import above.
  execFileSync(process.execPath, [...tsc, "--module", "NodeNext", "--lib", "ES2022", "--skipLibCheck", "saved.mts"], options);
  execFileSync(process.execPath, ["check.mjs"], options);
  const installed = JSON.parse(readFileSync(join(cwd, "node_modules/page-markdown/package.json"), "utf8"));
  console.log(JSON.stringify({
    package: installed.name, version: installed.version, node: process.version,
    typescript: pkg.devDependencies.typescript, linkedom: pkg.devDependencies.linkedom,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    checks: ["Document", "Element", "saved HTML", "trial", "Bundler", "NodeNext"],
  }, null, 2));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
