import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Maximize2, Minimize2, PenLine, RotateCcw, RotateCw } from "lucide-react";
import { Button, triggerHaptic } from "./ui";

type Point = { x: number; y: number };
type Stroke = Point[];

function getStrokesBounds(strokes: Stroke[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (strokes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasPoints = false;

  for (const stroke of strokes) {
    for (const p of stroke) {
      hasPoints = true;
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }

  if (!hasPoints) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Exports tightly cropped signature PNG.
 * Finds the minimum bounding box of all ink strokes and creates an export
 * with only the actual signature plus balanced padding (no giant blank margins).
 */
function exportCroppedSignature(strokes: Stroke[], strokeWidth = 3.5, strokeColor = "#1c1914"): string {
  const bounds = getStrokesBounds(strokes);
  if (!bounds) return "";

  const pad = 12;
  const inkWidth = Math.max(1, bounds.maxX - bounds.minX);
  const inkHeight = Math.max(1, bounds.maxY - bounds.minY);

  const outWidth = Math.round(inkWidth + pad * 2);
  const outHeight = Math.round(inkHeight + pad * 2);

  const canvas = document.createElement("canvas");
  const scale = 2; // High-DPI export
  canvas.width = outWidth * scale;
  canvas.height = outHeight * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.scale(scale, scale);
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = strokeColor;

  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    ctx.beginPath();
    ctx.moveTo(stroke[0].x - bounds.minX + pad, stroke[0].y - bounds.minY + pad);
    for (let i = 1; i < stroke.length; i++) {
      ctx.lineTo(stroke[i].x - bounds.minX + pad, stroke[i].y - bounds.minY + pad);
    }
    ctx.stroke();
  }

  return canvas.toDataURL("image/png");
}

/**
 * Pad-style vector signature capture with Fullscreen mode for phone/stylus.
 * - Stores vector strokes so canvas resizing NEVER truncates or pixelates drawings.
 * - Auto-crops empty margins on export so signature fills document boxes cleanly.
 * - Interactive Stroke Thickness "Glider" / Slider with quick presets (Fine, Normal, Bold).
 * - 1-tap "Rotate 90°" support for comfortable portrait/landscape orientation.
 */
export function SignatureCanvas({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const drawing = useRef(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [strokeWidth, setStrokeWidth] = useState<number>(3.5);
  const strokeWidthRef = useRef<number>(3.5);

  // Redraw all recorded strokes onto the canvas, scaled & aspect-fitted to canvas bounds
  const redraw = (widthOverride?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (width === 0 || height === 0) return;

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    ctx.clearRect(0, 0, width, height);

    const activeWidth = widthOverride ?? strokeWidthRef.current;
    ctx.lineWidth = activeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1c1914";

    const strokes = strokesRef.current;
    if (strokes.length > 0) {
      const bounds = getStrokesBounds(strokes);
      if (bounds) {
        const pad = 16;
        const availW = Math.max(1, width - pad * 2);
        const availH = Math.max(1, height - pad * 2);
        const inkW = Math.max(1, bounds.maxX - bounds.minX);
        const inkH = Math.max(1, bounds.maxY - bounds.minY);

        // Fit ink within the canvas preserving aspect ratio
        const scale = Math.min(availW / inkW, availH / inkH);
        const scaledW = inkW * scale;
        const scaledH = inkH * scale;
        const offsetX = pad + (availW - scaledW) / 2 - bounds.minX * scale;
        const offsetY = pad + (availH - scaledH) / 2 - bounds.minY * scale;

        for (const stroke of strokes) {
          if (stroke.length === 0) continue;
          ctx.beginPath();
          ctx.moveTo(stroke[0].x * scale + offsetX, stroke[0].y * scale + offsetY);
          for (let i = 1; i < stroke.length; i++) {
            ctx.lineTo(stroke[i].x * scale + offsetX, stroke[i].y * scale + offsetY);
          }
          ctx.stroke();
        }
      }
    } else if (value) {
      const img = new Image();
      img.onload = () => {
        if (!canvasRef.current) return;
        const c2 = canvasRef.current.getContext("2d");
        if (!c2) return;
        c2.clearRect(0, 0, width, height);
        const pad = 16;
        const availW = Math.max(1, width - pad * 2);
        const availH = Math.max(1, height - pad * 2);
        const imgScale = Math.min(availW / img.width, availH / img.height);
        const dw = img.width * imgScale;
        const dh = img.height * imgScale;
        const dx = pad + (availW - dw) / 2;
        const dy = pad + (availH - dh) / 2;
        c2.drawImage(img, dx, dy, dw, dh);
      };
      img.src = value;
    }
  };

  useEffect(() => {
    redraw();
    const handleResize = () => redraw();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [fullscreen, value]);

  // Lock body scroll when in fullscreen
  useEffect(() => {
    if (fullscreen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [fullscreen]);

  const handleStrokeWidthChange = (newWidth: number) => {
    setStrokeWidth(newWidth);
    strokeWidthRef.current = newWidth;
    redraw(newWidth);
    if (strokesRef.current.length > 0) {
      const croppedDataUrl = exportCroppedSignature(strokesRef.current, newWidth);
      if (croppedDataUrl) {
        onChange(croppedDataUrl);
      }
    }
  };

  const getPoint = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const p = getPoint(event);
    currentStrokeRef.current = [p];

    ctx.lineWidth = strokeWidthRef.current;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1c1914";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !currentStrokeRef.current) return;

    const p = getPoint(event);
    currentStrokeRef.current.push(p);

    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasInk(true);
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (currentStrokeRef.current && currentStrokeRef.current.length > 0) {
      strokesRef.current.push(currentStrokeRef.current);
      currentStrokeRef.current = null;
      triggerHaptic("light");
      setHasInk(true);

      const croppedDataUrl = exportCroppedSignature(strokesRef.current, strokeWidthRef.current);
      if (croppedDataUrl) {
        onChange(croppedDataUrl);
      }
    }
  };

  const clear = () => {
    triggerHaptic("medium");
    strokesRef.current = [];
    currentStrokeRef.current = null;
    setHasInk(false);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange("");
  };

  // 1-tap Rotate 90°: Rotates the stroke points around their bounding box center
  const rotate90 = () => {
    if (strokesRef.current.length === 0) return;
    triggerHaptic("light");
    const bounds = getStrokesBounds(strokesRef.current);
    if (!bounds) return;

    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;

    strokesRef.current = strokesRef.current.map((stroke) =>
      stroke.map((p) => ({
        x: cx - (p.y - cy),
        y: cy + (p.x - cx),
      })),
    );

    redraw();
    const cropped = exportCroppedSignature(strokesRef.current, strokeWidthRef.current);
    if (cropped) {
      onChange(cropped);
    }
  };

  const isInkPresent = hasInk || strokesRef.current.length > 0 || !!value;

  // Glider / Slider Control Component
  const ThicknessGlider = ({ compact = false }: { compact?: boolean }) => (
    <div className="flex items-center gap-2 bg-paper/90 border border-line rounded-xl px-2.5 py-1.5 shadow-2xs">
      <span className="text-2xs font-bold text-muted flex items-center gap-1 shrink-0 uppercase tracking-wider">
        <PenLine className="size-3 text-action" />
        {!compact && <span>Pen</span>}
      </span>
      <input
        type="range"
        min="1.5"
        max="8"
        step="0.5"
        value={strokeWidth}
        onChange={(e) => handleStrokeWidthChange(parseFloat(e.target.value))}
        className="h-1.5 w-16 sm:w-28 accent-action cursor-pointer rounded-lg bg-line/60"
        title="Adjust signature stroke thickness"
      />
      <div
        className="flex items-center justify-center size-5 rounded-full bg-white border border-line shadow-2xs shrink-0"
        title={`${strokeWidth}px stroke`}
      >
        <div
          className="rounded-full bg-ink transition-all"
          style={{
            width: `${Math.max(2, Math.min(14, strokeWidth * 1.8))}px`,
            height: `${Math.max(2, Math.min(14, strokeWidth * 1.8))}px`,
          }}
        />
      </div>
      <span className="text-2xs font-mono font-semibold text-ink w-7 text-right">{strokeWidth}px</span>
      {!compact && (
        <div className="hidden md:flex items-center gap-1 border-l border-line/60 pl-1.5 ml-1">
          {[
            { label: "Fine", val: 2 },
            { label: "Normal", val: 3.5 },
            { label: "Bold", val: 5.5 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleStrokeWidthChange(preset.val)}
              className={[
                "px-1.5 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer",
                Math.abs(strokeWidth - preset.val) < 0.3
                  ? "bg-action text-white shadow-2xs"
                  : "text-muted hover:text-ink hover:bg-paper",
              ].join(" ")}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 flex flex-col bg-card p-4 animate-in fade-in" : "grid gap-2"}>
      {fullscreen ? (
        <div className="flex items-center justify-between pb-3 border-b border-line gap-2 flex-wrap">
          <div>
            <h3 className="font-display font-bold text-ink">Client Digital Signature</h3>
            <p className="text-xs text-muted">Sign with finger or stylus · Auto-fits document</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <ThicknessGlider />
            <Button
              type="button"
              variant="ghost"
              onClick={rotate90}
              disabled={!isInkPresent}
              className="text-xs font-semibold flex items-center gap-1"
              title="Rotate 90 degrees if signed in portrait / landscape"
            >
              <RotateCw className="size-3.5" />
              <span>Rotate 90°</span>
            </Button>
            <Button type="button" variant="ghost" onClick={clear} className="text-xs">
              <RotateCcw className="size-3.5" /> Clear
            </Button>
            <Button
              type="button"
              variant="gold"
              onClick={() => {
                triggerHaptic("success");
                setFullscreen(false);
              }}
              className="text-xs font-bold"
            >
              <Minimize2 className="size-3.5" /> Done
            </Button>
          </div>
        </div>
      ) : null}

      <div className={fullscreen ? "flex-1 w-full my-2 relative" : "relative"}>
        {/* Crisp Signing Surface */}
        <div
          className={[
            "relative w-full rounded-2xl border-2 border-dashed bg-white overflow-hidden shadow-inner",
            fullscreen ? "h-full min-h-[55vh]" : "h-40",
            !isInkPresent && !disabled ? "border-gold/50" : "border-line",
          ].join(" ")}
        >
          {/* Guide watermark */}
          {!isInkPresent && !disabled && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 select-none">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#c4962c" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 20H7L3 3" /><path d="M6.5 15.5 3 3" /><path d="m6.5 15.5 3-3" /><path d="M13 13c-2.5 0-5 1.1-6.5 3" /><path d="M9.5 9.5c1.5 1.5 3.5 2 5.5 2" /><path d="M13 13c2-2 5-3 7-1" />
              </svg>
              <span className="text-xs font-medium text-[#c4962c]/80">Sign comfortably inside box</span>
              <div className="mt-2 w-36 border-b border-dashed border-[#c4962c]/30" />
            </div>
          )}

          <canvas
            ref={canvasRef}
            className={[
              "absolute inset-0 w-full h-full touch-none",
              disabled ? "opacity-60" : "cursor-crosshair",
            ].join(" ")}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            aria-label="Signature pad"
          />
        </div>

        {!fullscreen && !disabled && (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
            {isInkPresent && (
              <button
                type="button"
                onClick={rotate90}
                className="flex items-center gap-1 rounded-lg border border-line bg-white/95 px-2 py-1 text-2xs font-semibold text-muted hover:text-ink shadow-xs transition"
                title="Rotate 90 degrees"
              >
                <RotateCw className="size-3" />
                <span className="hidden sm:inline">Rotate</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setFullscreen(true);
              }}
              className="flex items-center gap-1 rounded-lg border border-line bg-white/95 px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink shadow-xs transition backdrop-blur-xs"
              title="Expand to Fullscreen"
            >
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          </div>
        )}
      </div>

      {!fullscreen && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Glider / Thickness Slider */}
          {!disabled && <ThicknessGlider />}

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <p className="text-2xs text-muted">
              {isInkPresent ? "✓ Signature captured (auto-fits box cleanly)." : "Finger or stylus"}
            </p>
            {!disabled ? (
              <div className="flex items-center gap-1.5">
                {isInkPresent && (
                  <Button type="button" variant="ghost" onClick={rotate90} className="h-8 min-h-0 text-xs px-2">
                    <RotateCw className="size-3" /> Rotate 90°
                  </Button>
                )}
                <Button type="button" variant="ghost" onClick={clear} className="h-8 min-h-0 text-xs px-2">
                  <RotateCcw className="size-3.5" /> Clear
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
