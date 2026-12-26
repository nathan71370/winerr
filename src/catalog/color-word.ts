const WORDS: Record<string, string> = { rouge: "rouge", blanc: "blanc", rose: "rosé", effervescent: "effervescent" };

/** The colour as written in a French web search or prompt; empty when unknown. */
export const colorWord = (color: string | null | undefined): string => (color && WORDS[color]) || "";
