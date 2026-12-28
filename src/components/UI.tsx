"use client";
import { useEffect, useRef } from "react";
import { Check, CircleHelp, AlertCircle, X, Crosshair } from "lucide-react";
export function Brand({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "brand-small" : ""}`}>
      <span className="brand-icon">
        <Crosshair size={24} strokeWidth={1.5} />
      </span>
      <span>
        ScopeLens<span className="brand-dot">.</span>
      </span>
    </span>
  );
}
export function Badge({ status }: { status: string }) {
  const kind = status.startsWith("Confirmed")
    ? "confirmed"
    : status === "Unclear"
      ? "unclear"
      : "missing";
  const Icon =
    kind === "confirmed"
      ? Check
      : kind === "unclear"
        ? CircleHelp
        : AlertCircle;
  return (
    <span className={`badge ${kind}`}>
      <Icon size={12} />
      {status === "Confirmed by client reply" ? "Reviewed answer" : status}
    </span>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "modal-wide" : ""}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
export async function copyText(text: string) {
  // Clipboard behavior adapted from ShreyaSingh0210/BriefReady. See notices.
  if (!navigator.clipboard?.writeText)
    throw new Error("Clipboard unavailable. Use the download option instead.");
  await navigator.clipboard.writeText(text);
}
