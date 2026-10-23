// In-process route checks: no browser, external service, or production database.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const reactPath = pathToFileURL(require.resolve("react")).href;
const state = { games: [], error: null };
globalThis.__catalogPageTest = state;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/catalog-store") return { url: "catalog-page:store", shortCircuit: true };
    if (specifier === "@/components/GameBrowser" || specifier === "@/components/CollectionView") return { url: "catalog-page:list", shortCircuit: true };
    if (specifier === "@/components/GameActions") return { url: "catalog-page:actions", shortCircuit: true };
    if (specifier === "next/navigation") return { url: "catalog-page:navigation", shortCircuit: true };
    if (specifier === "next/link") return { url: "catalog-page:link", shortCircuit: true };
    if (specifier === "next/image") return { url: "catalog-page:image", shortCircuit: true };
    if (specifier === "react" && context.parentURL?.startsWith("catalog-page:")) return next(reactPath, context);
    if (specifier.startsWith("@/")) {
      const prefix = new URL(`../src/${specifier.slice(2)}`, import.meta.url);
      const suffix = existsSync(fileURLToPath(prefix) + ".tsx") ? ".tsx" : ".ts";
      return next(prefix.href + suffix, context);
    }
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".tsx") && !/\.[a-z]+$/.test(specifier)) {
      const prefix = new URL(specifier, context.parentURL);
      return next(prefix.href + (existsSync(fileURLToPath(prefix) + ".tsx") ? ".tsx" : ".ts"), context);
    }
    if (specifier === "./site" && context.parentURL?.endsWith("games.ts")) return next(new URL("./site.ts", context.parentURL).href, context);
    return next(specifier, context);
  },
  load(url, context, next) {
    const stubs = {
      "catalog-page:store": "export async function loadCatalog() { return globalThis.__catalogPageTest; }",
      "catalog-page:list": 'import React from "react"; export function GameBrowser({games}) { return React.createElement("div",null,games.map(g => g.nameKr).join("|")); } export const CollectionView=GameBrowser;',
      "catalog-page:actions": "export function GameActions() { return null; }",
      "catalog-page:navigation": 'export function notFound() { throw new Error("NOT_FOUND"); }',
      "catalog-page:link": 'import React from "react"; export default function Link({href,children}) { return React.createElement("a",{href},children); }',
      "catalog-page:image": 'import React from "react"; export default function Image({src,alt}) { return React.createElement("img",{src,alt}); }',
    };
    if (stubs[url]) return { format: "module", source: stubs[url], shortCircuit: true };
    if (url.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(new URL(url), "utf8")}`, shortCircuit: true };
    if (url.endsWith(".tsx")) return { format: "module", source: ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText, shortCircuit: true };
    return next(url, context);
  },
});

const { games, playersText, coverSrc } = await import("../src/lib/games.ts");
const { default: Home } = await import("../src/app/page.tsx");
const { default: Collection } = await import("../src/app/collection/page.tsx");
const { default: Detail, generateMetadata } = await import("../src/app/game/[slug]/page.tsx");
const imported = { ...games[0], id: "999999", slug: "boardlife-999999", nameKr: "새로 가져온 게임", nameEn: "", minPlayers: 0, maxPlayers: 0, addedAt: "2026-10-23T12:00:00Z" };

test("home, cards, metadata and details all use the updated catalog", async () => {
  Object.assign(state, { games: [...games, imported], error: null });
  assert.match(renderToStaticMarkup(await Home()), /새로 가져온 게임/);
  assert.match(renderToStaticMarkup(await Collection()), /새로 가져온 게임/);
  const params = Promise.resolve({ slug: imported.slug });
  assert.equal((await generateMetadata({ params })).title, imported.nameKr + " · 보드게임 컬렉션");
  const html = renderToStaticMarkup(await Detail({ params }));
  assert.match(html, /새로 가져온 게임/);
  assert.match(html, /인원 미등록/);
  assert.equal(playersText(imported), "인원 미등록");
  assert.equal(coverSrc(imported), "/game-placeholder.svg");
});

test("unknown details distinguish missing games from a failed catalog read", async () => {
  Object.assign(state, { games, error: null });
  await assert.rejects(() => Detail({ params: Promise.resolve({ slug: "missing" }) }), /NOT_FOUND/);
  state.error = "추가 목록 연결 오류";
  assert.match(renderToStaticMarkup(await Home()), /추가 목록 연결 오류/);
  await assert.rejects(() => Detail({ params: Promise.resolve({ slug: imported.slug }) }), /불러오지 못했습니다/);
});
