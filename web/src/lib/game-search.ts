import { gameKey, type Candidate } from "./award-tree.ts";
import { validTitle } from "./awards.ts";

const BOARDLIFE = "https://boardlife.co.kr";
const DETAIL = /^(?:https?:\/\/)?(?:www\.|m\.)?boardlife\.co\.kr\/game\/([1-9]\d{0,7})(?:[/?#].*)?$/i;

// Keep nicknames out of the exact keys used to count votes.
const aliases = new Map([
  ["테포마", "테라포밍마스"], ["아르낙빅박스", "아르낙의잊혀진유적모험의궤"],
  ["아브라카다후", "아브라카후"], ["마네키네컬렉션", "마네키네콜렉션"],
  ["긍신", "궁신"], ["칸반이브이", "칸반ev"], ["궁신외교", "충신과외교관"],
  ["긍신외교", "충신과외교관"], ["테라스케이프", "테러스케이프"],
]);

export function gameSearch(raw: string) {
  const title = raw.trim();
  const id = DETAIL.exec(title)?.[1] ?? /^#([1-9]\d{0,7})$/.exec(title)?.[1] ?? /^[1-9]\d{1,7}$/.exec(title)?.[0];
  const key = gameKey(title);
  const initials = /^[ᄀ-ᄒ]+$/u.test(key);
  const terms = title.split(/\s+/).map(gameKey).filter(Boolean).map(k => aliases.get(k) ?? k);
  const href = id ? BOARDLIFE + "/game/" + id : validTitle(title)
    ? BOARDLIFE + "/search.php?" + new URLSearchParams({ query: title, page: "game" }) : null;

  function matches(name: string, english: string, source?: string, extra: string[] = []) {
    if (!title) return true;
    if (id && source === BOARDLIFE + "/game/" + id) return true;
    if (!key || (id && !/^\d+$/.test(title))) return false;
    const names = [name, english, ...extra].map(gameKey);
    if (initials) {
      // Decomposed Hangul begins each syllable with its leading consonant.
      return names.some(n => n.normalize("NFD").replace(/[^ᄀ-ᄒ]/gu, "").includes(key));
    }
    return names.some(n => n.includes(aliases.get(key) ?? key)) ||
      (terms.length > 1 && terms.every(t => names.some(n => n.includes(t))));
  }

  function candidate(g: Candidate): boolean {
    return matches(g.name, g.english, g.source) || !!g.parts?.some(candidate);
  }

  return { title, key, id, initials, href, matches, candidate };
}
