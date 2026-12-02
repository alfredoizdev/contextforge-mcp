import { pathTouched } from "./freshness.js";

export interface Candidate {
  id: string;
  title: string;
  content: string;
  last_confirmed_at: string | null;
  git: { repo: string; sha: string; related_paths: string[] };
}

export interface FlaggedMemory extends Candidate {
  changed: string[];
}

/**
 * Selects candidates whose related_paths were touched by a code change.
 *
 * `changedBySha` is keyed by each candidate's OWN stored `git.sha` (NOT by
 * repo) — every memory recorded the commit it was true as of, so it must be
 * diffed against `git diff <that memory's sha>..HEAD`, not against some
 * other memory's diff from the same repo. Callers should compute one
 * changed-files list per distinct sha and pass them all in this map.
 */
export function selectStale(
  candidates: Candidate[],
  changedBySha: Record<string, string[]>,
  opts: { max: number },
): FlaggedMemory[] {
  const out: FlaggedMemory[] = [];
  for (const c of candidates) {
    const changed = changedBySha[c.git.sha] ?? [];
    const hits = changed.filter((f) => pathTouched([f], c.git.related_paths));
    if (hits.length) out.push({ ...c, changed: hits });
    if (out.length >= opts.max) break;
  }
  return out;
}

export interface StaleEntry {
  id: string;
  title: string;
  changed: string[];
  related_paths: string[];
}

/**
 * Output shape for memory_check_freshness. Each flagged memory carries the
 * paths it tracks (`related_paths`) so an agent that replaces it via
 * memory_ingest + replaces can pass the same paths and keep the new memory
 * trackable. Extra output field only: older servers never see it.
 */
export function staleReport(flagged: FlaggedMemory[]): { flagged: StaleEntry[]; lines: string[] } {
  return {
    flagged: flagged.map((m) => ({
      id: m.id,
      title: m.title,
      changed: m.changed,
      related_paths: m.git.related_paths ?? [],
    })),
    lines: flagged.map(
      (m) =>
        `- [${m.id}] "${m.title}" — changed: ${m.changed.join(", ")} — related_paths: ${(m.git.related_paths ?? []).join(", ")}`,
    ),
  };
}
