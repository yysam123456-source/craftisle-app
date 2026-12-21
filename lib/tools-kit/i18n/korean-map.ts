// Revised Romanization jamo tables. Unicode Hangul syllable arithmetic is
// handled in text-i18n.ts; this file only holds the sound mappings.
export const KOREAN_INITIALS: string[] = ["g","kk","n","d","tt","r","m","b","pp","s","ss","","j","jj","ch","k","t","p","h"];
export const KOREAN_VOWELS: string[] = ["a","ae","ya","yae","eo","e","yeo","ye","o","wa","wae","oe","yo","u","wo","we","wi","yu","eu","ui","i"];
export const KOREAN_FINALS: string[] = ["","k","kk","k","n","nj","n","t","l","lk","lm","lb","ls","lt","lp","lh","m","p","pt","p","t","ng","t","t","k","t","p","t"];
// Common proper-noun exceptions (Revised Romanization has irregular readings).
export const KOREAN_EXCEPTIONS: Record<string, string> = {"서울":"seoul","부산":"busan","대구":"daegu","인천":"incheon","광주":"gwangju","대전":"daejeon","울산":"ulsan","세종":"sejong","제주":"jeju"};
