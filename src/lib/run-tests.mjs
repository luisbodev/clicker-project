import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const output = mkdtempSync(join(tmpdir(), "clicker-data-tests-"));

try {
  const compile = spawnSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--project", join(here, "tsconfig.tests.json"),
      "--outDir", output,
    ],
    { stdio: "inherit" },
  );
  if (compile.error) throw compile.error;
  if (compile.status !== 0) {
    process.exitCode = compile.status ?? 1;
  } else {
    const tests = readdirSync(output)
      .filter((file) => file.endsWith(".test.js"))
      .map((file) => join(output, file));
    const result = spawnSync(process.execPath, ["--test", ...tests], {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_PATH: [join(root, "node_modules"), process.env.NODE_PATH]
          .filter(Boolean)
          .join(process.platform === "win32" ? ";" : ":"),
      },
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
