#!/usr/bin/env node
// Refuses any mention of `eslint-comments/no-use` in a source file.
//
// Lint cannot enforce `no-use` on itself: one inline config that names the
// rule can switch it off for the whole file. So this script looks at the text
// instead. Files come from `git ls-files` (tracked plus untracked and not
// ignored) in the current directory. Exit 0 and no output: clean. Exit 1:
// hits on stderr. Exit 2: usage or environment error. stdout stays empty.
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";

const RULE = "eslint-comments/no-use";
const EXTENSIONS = /\.(?:[cm]?[jt]s|[jt]sx)$/u;

/**
 * ESLint decodes string escapes in inline configs, so `\u002f` and `\/` name
 * the rule as well as `/` does. Decode `\uXXXX` first, then `\X` to `X`.
 *
 * @param {string} line
 * @returns {string}
 */
function unescape(line) {
  return line
    .replace(/\\u([0-9a-fA-F]{4})/gu, (_m, hex) => String.fromCharCode(Number.parseInt(String(hex), 16)))
    .replace(/\\(.)/gsu, "$1");
}

/**
 * @param {string} p
 * @returns {string}
 */
const normalise = (p) => p.replaceAll("\\", "/").replace(/^(?:\.\/)+/u, "").replace(/\/+$/u, "");

/**
 * @param {string} message
 * @returns {void}
 */
function fail(message) {
  process.stderr.write(`error: ${message}\n`);
  process.exitCode = 2;
}

/** @returns {string[] | undefined} the exclusions, or undefined after a usage error */
function parseArgs() {
  /** @type {string[]} */
  const excludes = [];
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const value = args[i + 1];
    if (args[i] !== "--exclude" || value === undefined) {
      fail(`usage: eslint-config-check-no-use [--exclude <path>]... (got ${JSON.stringify(args[i])})`);
      return undefined;
    }
    excludes.push(normalise(value));
    i++;
  }
  return excludes;
}

/** @returns {string[] | undefined} */
function listFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out.split("\0").filter(Boolean);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    fail(
      code === "ENOENT"
        ? "git is not installed or not on PATH"
        : "this must run inside a git checkout (git ls-files failed)",
    );
    return undefined;
  }
}

function main() {
  const excludes = parseArgs();
  if (!excludes) return;
  const listed = listFiles();
  if (!listed) return;

  const files = listed.filter((file) => {
    const segments = file.split("/");
    if (segments.includes("node_modules") || !EXTENSIONS.test(file)) return false;
    return !excludes.some((ex) => file === ex || file.startsWith(`${ex}/`));
  });

  /** @type {string[]} */
  const hits = [];
  for (const file of files) {
    let text;
    try {
      if (!lstatSync(file).isFile()) continue; // gitlinks and directory symlinks
      text = readFileSync(file, "utf8");
    } catch (error) {
      const code = error instanceof Error && "code" in error ? error.code : undefined;
      if (code === "ENOENT") continue; // tracked but deleted
      fail(`cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    text.split(/\r\n|\n|\r/u).forEach((line, index) => {
      if (unescape(line).includes(RULE)) hits.push(`${file}:${String(index + 1)}: ${line.trim()}`);
    });
  }

  if (hits.length === 0) return;
  process.stderr.write(`${hits.join("\n")}\n`);
  process.stderr.write(
    `error: ${RULE} is named in ${String(hits.length)} place(s); an inline config that names it can switch the rule off for the whole file\n`,
  );
  process.exitCode = 1;
}

main();
