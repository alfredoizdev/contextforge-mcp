import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { confirmExtra, FRESHNESS_STALE_HINT } from "../src/freshness.js";
import { staleReport } from "../src/freshness-select.js";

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
    expect(FRESHNESS_STALE_HINT).toContain("related_paths");
    expect(FRESHNESS_STALE_HINT).not.toContain("re-ingest");
  });

  it("uses the exact agreed copy", () => {
    expect(FRESHNESS_STALE_HINT).toBe(
      "For each one: if it's still true, call memory_confirm; if a detail changed, call memory_correct with the new content; if the decision itself was replaced, save the new one with memory_ingest, replaces set to the old id and the same related_paths; if it no longer applies, call memory_forget. Don't save a copy without replaces.",
    );
  });

  it("memory_check_freshness uses the shared constant", () => {
    expect(indexSrc).toContain("FRESHNESS_STALE_HINT");
    expect(indexSrc).not.toContain("re-ingest with updated content");
  });
});

describe("stale results show tracked paths", () => {
  const flagged = [{
    id: "m1",
    title: "Auth flow",
    content: "c",
    last_confirmed_at: null,
    git: { repo: "r", sha: "s", related_paths: ["src/auth/", "src/login.ts"] },
    changed: ["src/auth/session.ts"],
  }];

  it("staleReport includes each flagged memory's related_paths", () => {
    const report = staleReport(flagged);
    expect(report.flagged).toEqual([{
      id: "m1",
      title: "Auth flow",
      changed: ["src/auth/session.ts"],
      related_paths: ["src/auth/", "src/login.ts"],
    }]);
    expect(report.lines[0]).toContain("src/auth/session.ts");
    expect(report.lines[0]).toContain("related_paths: src/auth/, src/login.ts");
  });

  it("memory_check_freshness builds its output with staleReport", () => {
    const start = indexSrc.indexOf('case "memory_check_freshness"');
    const end = indexSrc.indexOf('case "memory_confirm"');
    const block = indexSrc.slice(start, end);
    expect(block).toContain("staleReport(flagged)");
  });
});
