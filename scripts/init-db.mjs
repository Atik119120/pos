import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const rootDir = process.cwd();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hunter-pos-seed-"));

try {
  for (const file of ["types.ts", "seed.ts", "sqlite.ts"]) {
    const srcPath = path.join(rootDir, "lib", file);
    const sourceText = fs.readFileSync(srcPath, "utf8");
    const transpiled = ts.transpileModule(sourceText, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
      fileName: srcPath,
    });
    fs.writeFileSync(path.join(tmpDir, file.replace(/\.ts$/, ".js")), transpiled.outputText, "utf8");
  }

  // Ensure CommonJS requires inside tmpDir resolve workspace node_modules
  process.env.NODE_PATH = path.join(rootDir, "node_modules");
  const Module = require("node:module");
  Module._initPaths();

  const dbPath = process.env.DATABASE_PATH
    ? path.resolve(rootDir, process.env.DATABASE_PATH)
    : path.join(rootDir, "data", "hunter-cafe.db");

  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const target = `${dbPath}${suffix}`;
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }

  const sqliteMod = require(path.join(tmpDir, "sqlite.js"));
  sqliteMod.resetPosState();
  const info = sqliteMod.getDbInfo();

  console.log("SQLite database initialized successfully:");
  console.log(`  Path:   ${info.dbPath}`);
  console.log(`  Users:  ${info.usersCount} (hello@shofiullahahammad.com / ${process.env.ADMIN_DEFAULT_PASSWORD || "119120"})`);
  console.log(`  Items:  ${info.itemsCount}`);
  console.log(`  Orders: ${info.ordersCount}`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
