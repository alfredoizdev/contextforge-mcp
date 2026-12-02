import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { confirmExtra, FRESHNESS_STALE_HINT } from "../src/freshness.js";

const indexSrc = readFileSync(join(__dirname, "..", "src", "index.ts"), "utf8");

describe("memory_confirm git context", () => {
  it("memory_confirm sends current git context", () => {
    expect(confirmExtra({ repo: "r", sha: "h1" })).toEqual({
      git_context: { repo: "r", sha: "h1", related_paths: [] },
    });
  });

  it("memory_confirm outside a git repo sends no git_context", () => {
    expect(confirmExtra(null)).toBeUndefined();
  });

  it("the memory_confirm handler passes confirmExtra(currentGit()) to freshnessAction", () => {
    const start = indexSrc.indexOf('case "memory_confirm"');
    const end = indexSrc.indexOf('case "memory_correct"');
    const block = indexSrc.slice(start, end);
    expect(block).toContain('apiClient.freshnessAction("confirm", input.id, confirmExtra(currentGit()))');
  });
});

describe("stale hint", () => {
  it("names confirm/correct/forget and not re-ingest", () => {
    for (const t of ["memory_confirm", "memory_correct", "memory_forget"]) {
      expect(FRESHNESS_STALE_HINT).toContain(t);
    }
    expect(FRESHNESS_STALE_HINT).toContain("replaces");
    expect(FRESHNESS_STALE_HINT).not.toContain("re-ingest");
  });

  it("memory_check_freshness uses the shared constant", () => {
    expect(indexSrc).toContain("FRESHNESS_STALE_HINT");
    expect(indexSrc).not.toContain("re-ingest with updated content");
  });
});
