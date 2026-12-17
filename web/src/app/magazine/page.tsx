import { notFound } from "next/navigation";
import { Magazine } from "@/components/Magazine";
import { SOCIAL } from "@/lib/site";

export const metadata = { title: "매거진 · 서야모" };

export default function MagazinePage() {
  if (!SOCIAL) notFound();
  return <div className="wrap"><Magazine archive /></div>;
}
