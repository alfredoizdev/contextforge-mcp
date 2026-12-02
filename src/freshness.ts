import { execFileSync } from "child_process";

export function pathTouched(changedFiles: string[], relatedPaths: string[]): boolean {
  if (!relatedPaths.length) return false;
  return changedFiles.some((f) =>
    relatedPaths.some((p) => f === p || f.startsWith(p.endsWith("/") ? p : p + "/")),
  );
}

function git(args: string[], cwd?: string): string | null {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch { return null; }
}

export function currentGit(cwd: string = process.cwd()): { repo: string; sha: string } | null {
  const sha = git(["rev-parse", "HEAD"], cwd);
  if (!sha) return null;
  const url = git(["remote", "get-url", "origin"], cwd) ?? "local";
  const repo = url.replace(/^git@[^:]+:/, "").replace(/^https?:\/\/[^/]+\//, "").replace(/\.git$/, "");
  return { repo, sha };
}

export function changedSince(sha: string, cwd: string = process.cwd()): string[] {
  const out = git(["diff", "--name-only", `${sha}..HEAD`], cwd);
  return out ? out.split("\n").filter(Boolean) : [];
}

export interface GitContext {
  repo: string;
  sha: string;
  related_paths: string[];
}

export function buildGitContext(
  gitInfo: { repo: string; sha: string } | null,
  relatedPaths: string[],
): GitContext | null {
  return gitInfo ? { ...gitInfo, related_paths: relatedPaths ?? [] } : null;
}

/**
 * Extra body for `freshnessAction("confirm", ...)`: the current git context so
 * the server can move the memory's baseline sha. Outside a git repo there is
 * nothing to send (undefined), exactly like older clients.
 */
export function confirmExtra(
  gitInfo: { repo: string; sha: string } | null,
): { git_context: GitContext } | undefined {
  const git_context = buildGitContext(gitInfo, []);
  return git_context ? { git_context } : undefined;
}

export const FRESHNESS_STALE_HINT =
  "For each one: if it's still true, call memory_confirm; if a detail changed, call memory_correct with the new content; if the decision itself was replaced, save the new one with memory_ingest, replaces set to the old id and the same related_paths; if it no longer applies, call memory_forget. Don't save a copy without replaces.";
