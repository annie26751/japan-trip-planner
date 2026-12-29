"use client";

import { ArrowLeft, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * 휴대폰과 PC에서 모양이 달라지는 창.
 * mobile: page(전체 화면) | sheet(아래에서 올라옴) | dialog(가운데)
 * desktop: float(지도 위 카드) | modal(어두운 배경 위 가운데)
 */
type Props = {
  title: string; sub?: string; mobile: "page" | "sheet" | "dialog"; desktop: "float" | "modal";
  onClose: () => void; children: ReactNode; footer?: ReactNode; className?: string;
};

export default function Panel({ title, sub, mobile, desktop, onClose, children, footer, className = "" }: Props) {
  const box = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!box.current?.contains(before)) box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <div className={`layer m-${mobile} d-${desktop} ${className}`}>
      <div className="dim" onClick={onClose} />
      <section ref={box} className="panel" role="dialog" aria-label={title} tabIndex={-1}>
        <div className="panel-body">
          <header className="panel-head">
            {mobile === "page" && <button className="icon back" aria-label="뒤로" onClick={onClose}><ArrowLeft /></button>}
            <div>
              <h2>{title}</h2>
              {sub && <p className="sub">{sub}</p>}
            </div>
            {mobile !== "dialog" && <button className="icon close" aria-label="닫기" onClick={onClose}><X /></button>}
          </header>
          {children}
        </div>
        {footer && <div className="panel-foot">{footer}</div>}
      </section>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <span className="badge">{icon}</span>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
