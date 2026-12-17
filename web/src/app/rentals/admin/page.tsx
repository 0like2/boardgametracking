import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";

import { AuthButton } from "@/components/AuthButton";
import { RentalAdmin } from "@/components/RentalAdmin";
import { isAzitAdmin } from "@/lib/azit-admin";
import { SOCIAL } from "@/lib/site";

export const metadata: Metadata = {
  title: "보드게임 대여 관리",
  description: "보드게임 대여 신청을 확인하고 관리합니다.",
};
export const dynamic = "force-dynamic";

export default async function RentalAdminPage() {
  if (!SOCIAL) notFound();
  const allowed = await isAzitAdmin();

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-9">
      <Link href="/rentals" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink">
        <ArrowLeft size={16} /> 대여 목록
      </Link>
      {!allowed ? (
        <section className="mx-auto mt-8 flex max-w-md flex-col items-center gap-4 rounded-3xl border border-line bg-panel px-6 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-panel-2 text-ink-faint"><Lock size={26} /></span>
          <div>
            <h1 className="text-xl font-black">대여 관리 전용 화면입니다</h1>
            <p className="mt-2 text-sm text-ink-dim">운영 계정으로 로그인하면 신청 내용을 확인할 수 있어요.</p>
          </div>
          <AuthButton next="/rentals/admin" />
        </section>
      ) : (
        <div className="mt-6"><RentalAdmin /></div>
      )}
    </div>
  );
}
