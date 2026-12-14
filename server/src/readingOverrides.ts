// Phrases pinyin-pro misreads, with their correct pinyin (syllables separated by spaces).
// Loaded into pinyin-pro's dictionary by readings.ts, so they also steer how it splits a
// sentence into words. Add one when you find a misreading the rules in readings.ts can't
// catch, with a sentence in readings.test.ts that shows it.
export const READING_OVERRIDES: Record<string, string> = {
  长得: "zhǎng de",
  朝鲜: "cháo xiǎn",
  只得: "zhǐ dé",
  明白: "míng bai",
};
