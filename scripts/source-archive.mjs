import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
mkdirSync("public", { recursive: true });
rmSync("public/source.zip", { force: true });
execFileSync("zip", [
  "-q",
  "-r",
  "public/source.zip",
  "src",
  "docs",
  "licenses",
  "scripts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vitest.config.ts",
  "next.config.ts",
  "next-env.d.ts",
  ".env.example",
  ".gitignore",
  "LICENSE",
  "README.md",
  "THIRD_PARTY_NOTICES.md",
]);
