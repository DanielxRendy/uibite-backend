// Detects if a query is purely ASCII (English/Latin) or contains non-ASCII characters (other languages)
export function detectQueryLanguage(query: string): "english" | "other" {
  return /^[\x00-\x7F]+$/.test(query.trim()) ? "english" : "other";
}

// Detect if query is primarily an app name search (e.g. "Gojek", "apps like Tokopedia")
export function detectAppNameQuery(rawQuery: string): string | null {
  // "apps like X" or "similar to X" or "screens from X"
  const match = rawQuery.match(/(?:like|similar to|from|by)\s+([A-Z][a-zA-Z0-9]+)/);
  if (match) return match[1];

  // Single capitalized word that's not a known generic term — likely an app name
  const words = rawQuery.trim().split(/\s+/);
  if (words.length <= 2) {
    const capitalized = words.find((w) => /^[A-Z][a-zA-Z0-9]+$/.test(w));
    if (capitalized) return capitalized;
  }

  return null;
}

// Detect explicit result count in query (e.g. "top 5 apps", "show me 3")
export function detectResultLimit(query: string): number | undefined {
  const match = query.match(/\b(?:top|show|give me|get|find)\s+(\d+)\b|\b(\d+)\s+(?:results?|screens?|apps?)\b/i);
  if (match) {
    const num = parseInt(match[1] ?? match[2], 10);
    if (Number.isFinite(num) && num > 0 && num <= 50) return num;
  }
  return undefined;
}
