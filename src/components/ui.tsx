import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check, Crop, RotateCw, Sparkles, X, ZoomIn, ZoomOut } from "lucide-react";

/** Subtle tactile haptic feedback for physical touchscreens. */
export function triggerHaptic(type: "light" | "medium" | "heavy" | "success" | "warning" = "light") {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      if (type === "light") navigator.vibrate(12);
      else if (type === "medium") navigator.vibrate(25);
      else if (type === "heavy") navigator.vibrate(45);
      else if (type === "success") navigator.vibrate([15, 60, 15]);
      else if (type === "warning") navigator.vibrate([30, 80, 40]);
    } catch {
      // Ignore vibration blockers on certain devices
    }
  }
}

export async function run<T>(ok: string, action: () => Promise<T>): Promise<T | undefined> {
  try {
    const result = await action();
    triggerHaptic("success");
    if (ok) toast.success(ok);
    return result;
  } catch (error) {
    triggerHaptic("warning");
    toast.error(error instanceof Error ? error.message : "Something went wrong");
    return undefined;
  }
}

/** Minimum touch target: 48px height for fat fingers (HCI best practice). */
const MIN_TOUCH = "min-h-12";

export function Button({
  variant = "primary",
  className = "",
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "gold" | "ghost" | "danger" }) {
  const look = {
    primary: "bg-action text-on-action",
    gold:    "bg-gold text-on-gold",
    ghost:   "border border-line bg-card text-ink",
    danger:  "bg-danger text-on-action",
  }[variant];
  return (
    <button
      {...props}
      onClick={(e) => {
        triggerHaptic("light");
        onClick?.(e);
      }}
      className={`inline-flex ${MIN_TOUCH} items-center justify-center gap-2 rounded-xl px-5 font-display text-sm font-semibold tracking-wide transition active:scale-95 hover:opacity-90 disabled:pointer-events-none disabled:opacity-50 ${look} ${className}`}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted/70 leading-snug">{hint}</span>}
    </label>
  );
}

/** Base control styles — min-h-12 for 48dp touch targets on mobile. */
const control = `${MIN_TOUCH} w-full rounded-xl border border-line bg-card px-3 text-base text-ink placeholder:text-muted/70 outline-none focus:border-gold focus-visible:ring-2 focus-visible:ring-gold/40 sm:text-sm`;

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput(props, ref) {
    return <input ref={ref} {...props} className={`${control} ${props.className ?? ""}`} />;
  }
);

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} min-h-28 py-3 ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`${control} appearance-none bg-[radial-gradient(ellipse_at_right,_var(--tw-gradient-stops))] pr-8 cursor-pointer ${props.className ?? ""}`}
      style={{
        backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238d6916' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 0.75rem center",
        backgroundSize: "1rem",
        ...props.style,
      }}
    />
  );
}

export function Money({ cents }: { cents: number }) {
  const neg = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  const frac = String(abs % 100).padStart(2, "0");
  return <span className="tabular-nums">{neg ? "-" : ""}KES {whole}.{frac}</span>;
}

export function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "gold" | "ok" | "danger" }) {
  const look = {
    muted:   "bg-paper text-muted",
    gold:    "bg-gold/15 text-gold-deep",
    ok:      "bg-ok/10 text-ok",
    danger:  "bg-danger/10 text-danger",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${look}`}>{children}</span>;
}

export function statusTone(status: string): "muted" | "gold" | "ok" | "danger" {
  if (["approved", "accepted", "paid", "signed", "completed"].includes(status.toLowerCase())) return "ok";
  if (["overdue", "rejected", "void", "cancelled", "hold"].includes(status.toLowerCase())) return "danger";
  if (["sent", "viewed", "partial", "issued", "production / sourcing", "ready"].includes(status.toLowerCase())) return "gold";
  return "muted";
}

export function Panel({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="font-display text-lg font-semibold">{title}</h2> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Sticky navigation header for detail views so users never get stuck when scrolling */
export function StickyDetailBar({
  backTo,
  backLabel,
  title,
  subtitle,
  badge,
  children,
}: {
  backTo: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="sticky top-0 z-30 -mx-4 -mt-4 mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-card/90 px-4 py-2.5 backdrop-blur-md shadow-2xs sm:-mx-6 sm:px-6 sm:-mt-6">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          to={backTo}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 text-xs font-bold text-ink hover:border-action/40 hover:text-action transition-all shrink-0 active:scale-95"
        >
          <span>←</span>
          <span className="hidden sm:inline">{backLabel}</span>
          <span className="sm:hidden">Back</span>
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-display text-sm font-extrabold sm:text-base text-ink">
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="truncate text-[11px] text-muted">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {children && (
        <div className="flex items-center gap-1.5 shrink-0">
          {children}
        </div>
      )}
    </div>
  );
}

export function Empty({
  text,
  icon,
  action,
}: {
  text: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line px-4 py-10 text-center">
      {icon && <div className="text-muted/60">{icon}</div>}
      <p className="text-sm text-muted">{text}</p>
      {action && <div>{action}</div>}
    </div>
  );
}

/** Spinner for loading states. */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

/** Skeleton block for content loading placeholders. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-line/60 ${className}`} />;
}

/**
 * BottomSheet — slides up from the bottom on mobile, renders as a centered
 * dialog on desktop.  Swipe-to-dismiss is provided via the backdrop tap.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  // Prevent body scroll and handle Escape key while open
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-line bg-card shadow-2xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-300 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle — mobile only */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-line" />
        </div>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="font-display text-lg font-bold text-ink">{title || "Touchline"}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-muted/15 hover:text-ink transition-colors font-bold text-base"
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

import { flushOutbox } from "@/lib/offline-outbox";

/**
 * NetworkBanner — shows an offline warning when the browser loses connectivity.
 * Also replays queued outbox actions automatically once connection returns.
 * Renders nothing while online and empty queue.
 */
export function NetworkBanner() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const updateQueue = () => {
      try {
        const raw = localStorage.getItem("tl-offline-outbox");
        const list = raw ? JSON.parse(raw) : [];
        setPendingCount(Array.isArray(list) ? list.length : 0);
      } catch {
        setPendingCount(0);
      }
    };

    updateQueue();
    const on = () => {
      setOnline(true);
      updateQueue();
      setSyncing(true);
      flushOutbox().then(({ synced }) => {
        setSyncing(false);
        updateQueue();
        if (synced > 0) {
          import("sonner").then(({ toast }) => toast.success(`Synced ${synced} offline item${synced > 1 ? "s" : ""}`));
        }
      }).catch(() => setSyncing(false));
    };
    const off = () => {
      setOnline(false);
      updateQueue();
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("tl-outbox-updated", updateQueue);

    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("tl-outbox-updated", updateQueue);
    };
  }, []);

  if (online && pendingCount === 0) return null;

  const triggerSync = () => {
    setSyncing(true);
    flushOutbox().then(({ synced, failed }) => {
      setSyncing(false);
      if (synced > 0) {
        import("sonner").then(({ toast }) => toast.success(`Synced ${synced} offline item${synced > 1 ? "s" : ""}`));
      } else if (failed > 0) {
        import("sonner").then(({ toast }) => toast.error("Could not sync items. Server may be unreachable."));
      }
    }).catch(() => setSyncing(false));
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed left-0 right-0 top-0 z-[100] flex items-center justify-between gap-2 bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <div className="flex items-center gap-2">
        <span className="inline-block size-2 rounded-full bg-white/80 animate-pulse" />
        <span>
          {!online
            ? "You are offline — changes and signatures are saved locally and will sync when connected."
            : syncing
            ? `Syncing ${pendingCount} pending offline action${pendingCount > 1 ? "s" : ""}…`
            : `${pendingCount} offline action${pendingCount > 1 ? "s" : ""} ready to sync.`}
        </span>
      </div>
      {pendingCount > 0 && (
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px] uppercase font-bold">
            {pendingCount} queued
          </span>
          {online && (
            <button
              type="button"
              disabled={syncing}
              onClick={triggerSync}
              className="rounded bg-black/30 px-2 py-0.5 text-[10px] uppercase font-bold hover:bg-black/40 transition disabled:opacity-50"
            >
              {syncing ? "Syncing…" : "Sync Now"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Stamp Crop, Zoom, and Background Cleaner Modal.
 * Allows centering the rubber stamp, zooming in to remove background desk/shadows,
 * rotating, and optionally turning white paper pixels transparent.
 */
export function StampCropperModal({
  imageSrc,
  onClose,
  onApply,
}: {
  imageSrc: string;
  onClose: () => void;
  onApply: (dataUrl: string) => void;
}) {
  const [zoom, setZoom] = useState(1.25);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [removeBg, setRemoveBg] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const panStart = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      render();
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const render = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.translate(size / 2 + pan.x, size / 2 + pan.y);
    ctx.rotate((rotation * Math.PI) / 180);

    // Cover frame so the stamp fills the viewfinder without black letterbox bars
    const baseScale = Math.max(size / img.width, size / img.height);
    const finalScale = baseScale * zoom;
    const dw = img.width * finalScale;
    const dh = img.height * finalScale;

    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    if (removeBg) {
      const imgData = ctx.getImageData(0, 0, size, size);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luminance > 200) {
          const alpha = Math.max(0, 255 - (luminance - 200) * (255 / 45));
          data[i + 3] = Math.min(data[i + 3], alpha);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  };

  useEffect(() => {
    render();
  }, [zoom, pan, rotation, removeBg]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX, y: e.clientY };
    panStart.current = { ...pan };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({
      x: panStart.current.x + dx,
      y: panStart.current.y + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const rotate90 = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleSave = () => {
    const img = imgRef.current;
    if (!img) return;

    // High-resolution 512x512 export
    const outCanvas = document.createElement("canvas");
    outCanvas.width = 512;
    outCanvas.height = 512;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    const size = 512;
    const previewSize = canvasRef.current?.width || 280;
    const scaleFactor = size / previewSize;

    ctx.save();
    ctx.translate(size / 2 + pan.x * scaleFactor, size / 2 + pan.y * scaleFactor);
    ctx.rotate((rotation * Math.PI) / 180);

    const baseScale = Math.max(size / img.width, size / img.height);
    const finalScale = baseScale * zoom;
    const dw = img.width * finalScale;
    const dh = img.height * finalScale;

    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    let minX = size, minY = size, maxX = 0, maxY = 0;
    let hasInk = false;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

        if (removeBg && luminance > 195) {
          const alpha = Math.max(0, 255 - (luminance - 195) * (255 / 45));
          data[idx + 3] = Math.min(data[idx + 3], alpha);
        }

        // Ink detection: non-transparent and not white paper
        if (data[idx + 3] > 40 && luminance < 235) {
          hasInk = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    let finalDataUrl = outCanvas.toDataURL("image/png");

    // Auto-trim to ink bounding box so stamp accepts and fills the entire allocated space cleanly
    if (hasInk && maxX > minX && maxY > minY) {
      const pad = 12;
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const sw = Math.min(size - sx, Math.max(1, maxX - minX + pad * 2));
      const sh = Math.min(size - sy, Math.max(1, maxY - minY + pad * 2));

      const trimmed = document.createElement("canvas");
      trimmed.width = sw;
      trimmed.height = sh;
      const tCtx = trimmed.getContext("2d");
      if (tCtx) {
        tCtx.drawImage(outCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        finalDataUrl = trimmed.toDataURL("image/png");
      }
    }

    onApply(finalDataUrl);
    triggerHaptic("success");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-line">
          <div>
            <h3 className="font-display text-sm font-bold text-ink">Adjust &amp; Frame Stamp</h3>
            <p className="text-2xs text-muted">Drag to pan · Zoom to crop out background desk</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:text-ink hover:bg-paper"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Viewfinder Frame */}
        <div className="relative mx-auto size-70 rounded-2xl border-2 border-dashed border-action/60 bg-paper overflow-hidden flex items-center justify-center shadow-inner select-none touch-none">
          {/* Subtle stamp guide circle */}
          <div className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-action/30" />
          <div className="pointer-events-none absolute inset-6 rounded-lg border border-dashed border-action/20" />

          <canvas
            ref={canvasRef}
            width={280}
            height={280}
            className="cursor-grab active:cursor-grabbing w-full h-full"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />
        </div>

        {/* Controls */}
        <div className="space-y-3">
          {/* Zoom Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted shrink-0 flex items-center gap-1 font-semibold">
                <ZoomOut className="size-3.5" /> Zoom
              </span>
              <input
                type="range"
                min="0.8"
                max="5.0"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="flex-1 accent-action cursor-pointer"
              />
              <span className="text-muted shrink-0 font-mono text-2xs w-10 text-right font-bold">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-end gap-1">
              {[
                { label: "1×", val: 1.0 },
                { label: "1.5×", val: 1.5 },
                { label: "2.5×", val: 2.5 },
                { label: "3.5×", val: 3.5 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setZoom(p.val)}
                  className={[
                    "px-1.5 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer",
                    Math.abs(zoom - p.val) < 0.1
                      ? "bg-action text-white shadow-2xs"
                      : "text-muted hover:text-ink hover:bg-paper border border-line/60",
                  ].join(" ")}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action pills */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={rotate90}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink transition"
            >
              <RotateCw className="size-3.5 text-action" />
              <span>Rotate 90°</span>
            </button>

            <button
              type="button"
              onClick={() => setRemoveBg((prev) => !prev)}
              className={[
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer",
                removeBg
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-line bg-paper text-muted hover:text-ink",
              ].join(" ")}
            >
              <Sparkles className="size-3.5" />
              <span>{removeBg ? "✨ Clean Ink (On)" : "Clean Paper (Off)"}</span>
            </button>
          </div>
        </div>

        {/* Submit */}
        <div className="pt-2 border-t border-line flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} className="text-xs">
            Cancel
          </Button>
          <Button
            type="button"
            variant="gold"
            onClick={handleSave}
            className="text-xs font-bold flex items-center gap-1.5"
          >
            <Check className="size-4" />
            <span>Apply Cropped Stamp</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Stamp / Logo uploader allowing both Device File/Gallery selection AND live camera snapshot,
 * with real-time interactive crop, zoom, and background paper removal.
 */
export function StampUploadField({
  value,
  onChange,
  label = "Company Stamp or Seal (optional)",
  hint = "Upload your company rubber stamp, seal, or logo from device files or take a live photo. It will automatically fit onto the document.",
}: {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  hint?: string;
}) {
  const [cropFileSrc, setCropFileSrc] = useState<string | null>(null);

  const handleFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = (ev.target?.result as string) ?? "";
      if (src) setCropFileSrc(src);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      {label && <label className="block text-xs font-semibold text-muted mb-1">{label}</label>}
      {hint && <p className="text-[11px] text-muted mb-2">{hint}</p>}

      {!value ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Option 1: File / Gallery Picker */}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-background/50 px-3 py-3 text-xs font-semibold text-ink hover:border-action/60 hover:bg-background transition-all text-center">
            <span className="text-base">📁</span>
            <span>Choose from Device / Files</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          {/* Option 2: Live Camera Snapshot */}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-background/50 px-3 py-3 text-xs font-semibold text-ink hover:border-action/60 hover:bg-background transition-all text-center">
            <span className="text-base">📸</span>
            <span>Take Photo with Camera</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20 p-2.5">
          <div className="h-20 w-28 rounded-lg border border-line bg-white p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
            <img src={value} alt="Stamp preview" className="h-full w-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">✅ Stamp Uploaded &amp; Fitted</p>
            <p className="text-[11px] text-muted truncate">Cropped and fitted cleanly to document stamp box</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCropFileSrc(value)}
                className="text-[11px] font-semibold text-action hover:underline cursor-pointer flex items-center gap-1"
              >
                <Crop className="size-3" /> Re-crop / Adjust
              </button>
              <span className="text-muted text-xs">·</span>
              <label className="cursor-pointer text-[11px] font-semibold text-action hover:underline">
                Replace from Device
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>
              <span className="text-muted text-xs">·</span>
              <label className="cursor-pointer text-[11px] font-semibold text-action hover:underline">
                Retake Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>
              <span className="text-muted text-xs">·</span>
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stamp Cropper & Background Cleaner Modal */}
      {cropFileSrc && (
        <StampCropperModal
          imageSrc={cropFileSrc}
          onClose={() => setCropFileSrc(null)}
          onApply={(croppedUrl) => {
            onChange(croppedUrl);
            setCropFileSrc(null);
          }}
        />
      )}
    </div>
  );
}

// ── View toggle ──────────────────────────────────────────────────────────────
export function useViewMode(key: string, defaultMode: "linear" | "grid" = "grid") {
  const stored = typeof window !== "undefined" ? (localStorage.getItem(`viewMode:${key}`) as "linear" | "grid" | null) : null;
  const [mode, setMode] = useState<"linear" | "grid">(stored ?? defaultMode);
  const toggle = (m: "linear" | "grid") => {
    setMode(m);
    if (typeof window !== "undefined") localStorage.setItem(`viewMode:${key}`, m);
  };
  return [mode, toggle] as const;
}

export function ViewToggle({ mode, onChange }: { mode: "linear" | "grid"; onChange: (m: "linear" | "grid") => void }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-background p-0.5 shadow-2xs shrink-0">
      <button
        type="button"
        title="List view"
        onClick={() => onChange("linear")}
        className={[
          "rounded-md px-2 py-1.5 transition-all",
          mode === "linear" ? "bg-action text-black shadow-xs" : "text-muted hover:text-ink",
        ].join(" ")}
      >
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className="block">
          <rect x="0" y="1"  width="13" height="2" rx="1" fill="currentColor"/>
          <rect x="0" y="5.5" width="13" height="2" rx="1" fill="currentColor"/>
          <rect x="0" y="10" width="13" height="2" rx="1" fill="currentColor"/>
        </svg>
      </button>
      <button
        type="button"
        title="Grid view"
        onClick={() => onChange("grid")}
        className={[
          "rounded-md px-2 py-1.5 transition-all",
          mode === "grid" ? "bg-action text-black shadow-xs" : "text-muted hover:text-ink",
        ].join(" ")}
      >
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className="block">
          <rect x="0" y="0" width="5.5" height="5.5" rx="1.2" fill="currentColor"/>
          <rect x="7.5" y="0" width="5.5" height="5.5" rx="1.2" fill="currentColor"/>
          <rect x="0" y="7.5" width="5.5" height="5.5" rx="1.2" fill="currentColor"/>
          <rect x="7.5" y="7.5" width="5.5" height="5.5" rx="1.2" fill="currentColor"/>
        </svg>
      </button>
    </div>
  );
}
