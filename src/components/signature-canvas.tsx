import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { Button, triggerHaptic } from "./ui";

/**
 * Pad-style signature capture with Fullscreen mode for comfortable client signing on phone/glass.
 * Emits a PNG data URL.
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
  const drawing = useRef(false);
  const dirty = useRef(false);
  const [fullscreen, setFullscreen] = useState(false);

  const resizeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    
    // Save previous image if dirty before resize
    let prevData: ImageData | null = null;
    if (dirty.current && canvas.width > 0 && canvas.height > 0) {
      try {
        prevData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      } catch {
        // Ignore cross-origin / empty
      }
    }

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1c1914";

    if (prevData) {
      ctx.putImageData(prevData, 0, 0);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
  };

  useEffect(() => {
    resizeCanvas();
    const handleResize = () => resizeCanvas();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [fullscreen]);

  // Prevent scroll when in fullscreen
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

  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = point(event);
    ctx.lineTo(x, y);
    ctx.stroke();
    dirty.current = true;
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (dirty.current && canvasRef.current) {
      triggerHaptic("light");
      onChange(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clear = () => {
    triggerHaptic("medium");
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    dirty.current = false;
    onChange("");
  };

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 flex flex-col bg-card p-4 animate-in fade-in" : "grid gap-2"}>
      {fullscreen ? (
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <h3 className="font-display font-bold text-ink">Client Signature</h3>
            <p className="text-xs text-muted">Please sign comfortably on screen</p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={clear}>
              <RotateCcw className="size-4" /> Clear
            </Button>
            <Button
              type="button"
              variant="gold"
              onClick={() => {
                triggerHaptic("success");
                setFullscreen(false);
              }}
            >
              <Minimize2 className="size-4" /> Done
            </Button>
          </div>
        </div>
      ) : null}

      <div className={fullscreen ? "flex-1 w-full my-2 relative" : "relative"}>
        <canvas
          ref={canvasRef}
          className={[
            "w-full touch-none rounded-2xl border border-line bg-card shadow-xs",
            fullscreen ? "h-full min-h-[50vh]" : "h-40",
            disabled ? "opacity-60" : "",
          ].join(" ")}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          aria-label="Signature pad"
        />

        {!fullscreen && !disabled && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setFullscreen(true);
            }}
            className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-lg border border-line bg-card/90 px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink shadow-xs transition backdrop-blur-xs"
            title="Expand to Fullscreen"
          >
            <Maximize2 className="size-3.5" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        )}
      </div>

      {!fullscreen && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">{value ? "✓ Signature captured." : "Sign with finger or stylus inside box."}</p>
          {!disabled ? (
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="ghost" onClick={clear} className="h-9 min-h-0 text-xs px-3">
                <RotateCcw className="size-3.5" /> Clear
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
