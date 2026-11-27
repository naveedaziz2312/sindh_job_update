export interface JobSuggestion {
  id: number;
  slug: string;
  title: string;
  department: string;
  organization: string;
  district: string;
  province: string;
  deadline: string;
}

export interface DepartmentSuggestion {
  id: number;
  name: string;
  slug: string;
  officialDomain: string;
  activeJobsCount: number;
}

export interface SearchSuggestionsResponse {
  query: string;
  jobs: JobSuggestion[];
  departments: DepartmentSuggestion[];
}

export function normalizeSearchQuery(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function splitHighlightSegments(
  text: string,
  query: string
): Array<{ text: string; match: boolean }> {
  const cleanQuery = normalizeSearchQuery(query);
  if (!cleanQuery || !text) {
    return [{ text, match: false }];
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = cleanQuery.toLowerCase();
  const segments: Array<{ text: string; match: boolean }> = [];

  let cursor = 0;
  let matchIndex = lowerText.indexOf(lowerQuery, cursor);

  while (matchIndex !== -1) {
    if (matchIndex > cursor) {
      segments.push({ text: text.slice(cursor, matchIndex), match: false });
    }
    segments.push({
      text: text.slice(matchIndex, matchIndex + cleanQuery.length),
      match: true,
    });
    cursor = matchIndex + cleanQuery.length;
    matchIndex = lowerText.indexOf(lowerQuery, cursor);
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}

export function mergeDepartmentSuggestions(
  tableDepts: DepartmentSuggestion[],
  activeJobDepts: Array<{ name: string; count: number }>,
  limit = 5
): DepartmentSuggestion[] {
  const seen = new Map<string, DepartmentSuggestion>();

  for (const dept of tableDepts) {
    const key = dept.name.trim().toLowerCase();
    if (!key) continue;
    seen.set(key, dept);
  }

  for (const extra of activeJobDepts) {
    const cleanName = extra.name.trim();
    const key = cleanName.toLowerCase();
    if (!key) continue;
    const existing = seen.get(key);
    if (existing) {
      if (extra.count > existing.activeJobsCount) {
        seen.set(key, { ...existing, activeJobsCount: extra.count });
      }
    } else {
      seen.set(key, {
        id: -(seen.size + 1),
        name: cleanName,
        slug: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        officialDomain: '',
        activeJobsCount: extra.count,
      });
    }
  }

  return Array.from(seen.values())
    .sort((a, b) => b.activeJobsCount - a.activeJobsCount || a.name.localeCompare(b.name))
    .slice(0, limit);
}
