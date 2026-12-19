"use client";

import { useLayoutEffect, useRef } from "react";
import { ArrowLeft, X } from "lucide-react";

type Props = {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onBack?: () => void;
  origin?: HTMLImageElement | null;
};

// Animate a copy in the dialog's top layer, outside the shelf and panel scroll clips.
function pullBox(dialog: HTMLDialogElement, origin: HTMLImageElement) {
  const panel = dialog.querySelector<HTMLElement>(".card-in");
  const cover = panel?.querySelector<HTMLElement>("[data-box-front]");
  if (!panel || !cover || !origin.complete || !origin.naturalWidth || !origin.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = origin.getBoundingClientRect();
  const to = cover.getBoundingClientRect();
  if (!from.width || !from.height || to.width <= 24 || to.height <= 24) return;
  const size = Math.min((to.width - 24) / origin.naturalWidth, (to.height - 24) / origin.naturalHeight);
  const width = size * origin.naturalWidth;
  const height = size * origin.naturalHeight;
  const x = from.left + from.width / 2 - to.left - to.width / 2;
  const y = from.top + from.height / 2 - to.top - to.height / 2;
  const spine = origin.hasAttribute("data-spine");
  const stacked = spine && from.width > from.height;
  const scale = stacked ? from.width / width : from.height / height;
  const axis = stacked ? "rotateX" : "rotateY";
  const ratio = stacked ? from.height / (scale * height) : from.width / (scale * width);
  const angle = spine ? -Math.acos(Math.min(1, ratio)) * 180 / Math.PI : -14;
  const flyer = document.createElement("img");
  flyer.alt = "";
  flyer.src = origin.currentSrc || origin.src;
  flyer.className = "shelf-flight";
  Object.assign(flyer.style, {
    width: width + "px", height: height + "px",
    top: to.top + (to.height - height) / 2 + "px", left: to.left + (to.width - width) / 2 + "px",
  });
  dialog.appendChild(flyer);
  const appear = panel.animate([{ opacity: 0 }, { opacity: 0, offset: .38 }, { opacity: 1 }], 480);
  const flight = flyer.animate([
    { transform: `translate(${x}px,${y}px) perspective(650px) ${axis}(${angle}deg) scale(${scale})` },
    { transform: `translate(${x * .92}px,${y * .92 - 20}px) perspective(650px) ${axis}(${spine ? angle * .63 : -26}deg) rotateZ(-4deg) scale(${scale * 1.25})`, offset: .28 },
    { transform: "translate(0, -4px) perspective(650px) rotateY(3deg) scale(1.04)", offset: .83 },
    { transform: "translate(0,0) perspective(650px) rotateY(0) scale(1)" },
  ], { duration: 500, easing: "cubic-bezier(.22,.55,.3,1)" });
  flight.onfinish = () => flyer.remove();
  return () => { appear.cancel(); flight.cancel(); flyer.remove(); };
}

export function Sheet({ title, children, onClose, onBack, origin }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    const cancel = origin && pullBox(dialog, origin);
    return () => {
      cancel?.();
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, [origin]);

  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [title]);

  return (
    <dialog ref={ref} aria-label={title} className="game-dialog"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} className="card-in max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-2 border-ink bg-bg sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-bg/95 px-5 py-4 backdrop-blur">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="뒤로"
              className="-ml-1 rounded-lg p-1 text-ink-dim hover:bg-panel hover:text-ink">
              <ArrowLeft size={20} />
            </button>
          )}
          <h2 className="min-w-0 flex-1 text-base leading-snug font-black">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기"
            className="-mr-1 rounded-lg p-1 text-ink-dim hover:bg-panel hover:text-ink">
            <X size={20} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </dialog>
  );
}
