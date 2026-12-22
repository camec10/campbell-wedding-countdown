// Name matching (WS-RS-1): ignore case, accents and extra spaces; otherwise exact. Never partial or fuzzy.
export const MAX_NAME_LENGTH = 100;

// Folds a name to lower case without accents or extra spaces, for exact matching.
export function normalizeName(input) {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFD").replace(/\p{M}+/gu, "")      // strip accents
    .replace(/[\u2018\u2019\u02bc]/g, "'")           // curly apostrophes
    .toLowerCase()
    .replace(/\s+/gu, " ").trim();
}
