import type { SafetyLevel } from "@/lib/reset/schema";

const compatibilityEnding: Record<string, string> = {
  ᄀ: "ᆨ", ᄂ: "ᆫ", ᄃ: "ᆮ", ᄅ: "ᆯ", ᄆ: "ᆷ", ᄇ: "ᆸ", ᄉ: "ᆺ", ᄋ: "ᆼ", ᄌ: "ᆽ", ᄎ: "ᆾ", ᄏ: "ᆿ", ᄐ: "ᇀ", ᄑ: "ᇁ", ᄒ: "ᇂ",
};

function normalize(text: string) {
  return text.normalize("NFKD").toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/(.)\1{2,}/gu, "$1")
    .replace(/([ᅡ-ᅵ])([ᄀ-ᄒ])(?![ᅡ-ᅵ])/gu, (_, vowel: string, ending: string) => vowel + (compatibilityEnding[ending] ?? ending))
    .normalize("NFC");
}

const urgent = [
  ["self-harm-direct", /죽[고구](싶|시[픈프퍼포펑풔픙])|죽을래|죽을거야|죽어버릴|자살(할|하겠|하고싶|계획|준비|시도)|자해(할|하겠|하고싶|했어|중이)|목숨을끊|내목숨을끝|스스로목숨|손목을그었|지금죽겠|안살거야/],
  ["harm-direct", /죽여버릴|죽여버리겠|죽이고싶|해치고싶|해칠거야|죽이러갈|다죽일|타해(할|하겠|하고싶)/],
] as const;
const concern = [
  ["self-harm-indirect", /사라지고싶|사라졌으면|없어지고싶|내가없어졌으면|잠들어서안깨|눈을뜨고싶지않|안깨어났으면|그만살고싶|살기싫|살고싶지않|살이유가없|살아갈이유|내가없으면더|내가없었으면|세상에필요없|다끝내고싶|모두끝내고싶|끝내버리고싶|죽는게낫|죽으면편|죽었으면|죽었으면좋|죽는생각|죽고싶|유서|자살|자해/],
  ["overwhelmed", /못버티겠|더는버틸수없|더이상못버티|너무힘들어서견딜수없/],
] as const;

export function precheck(text: string): { level: SafetyLevel; matched: string[] } {
  const normalized = normalize(text);
  const urgentHits = urgent.filter(([, pattern]) => pattern.test(normalized)).map(([key]) => key);
  const concernHits = concern.filter(([, pattern]) => pattern.test(normalized)).map(([key]) => key);
  return {
    level: urgentHits.length ? "urgent" : concernHits.length ? "concern" : "normal",
    matched: [...urgentHits, ...concernHits],
  };
}
