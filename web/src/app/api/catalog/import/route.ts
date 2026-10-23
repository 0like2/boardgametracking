import { NextResponse } from "next/server";

import { isAzitAdmin } from "@/lib/azit-admin";
import { validateCatalogImport } from "@/lib/catalog-import";
import { importCatalog } from "@/lib/catalog-store";
import { SOCIAL } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;

export async function POST(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!(await isAzitAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "JSON 형식으로 요청해주세요." }, { status: 415 });
  }
  const declaredSize = Number(request.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_BODY_BYTES) return tooLarge();

  let body: unknown;
  try {
    const raw = await readBody(request);
    if (raw === null) return tooLarge();
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const checked = validateCatalogImport(body);
  if (!checked.games) return NextResponse.json({ error: checked.error }, { status: 400 });

  const result = await importCatalog(checked.games);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 503 });
  return NextResponse.json({ added: result.added, duplicates: result.duplicates });
}

async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let result = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return result + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    result += decoder.decode(value, { stream: true });
  }
}

function tooLarge() {
  return NextResponse.json({ error: "요청 내용이 너무 깁니다." }, { status: 413 });
}
