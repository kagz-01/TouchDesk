import { useState } from "react";
import { Share2 } from "lucide-react";
import { createShareLink } from "@/lib/touchline/api";
import { Button, triggerHaptic } from "./ui";

/**
 * MobileShareButton
 * Triggers native OS share sheet (WhatsApp, Telegram, Files, AirDrop, etc.)
 * with the branded document link. Falls back to clipboard copying.
 */
export function MobileShareButton({
  kind,
  docId,
  title,
  className = "",
}: {
  kind: string;
  docId: string;
  title: string;
  className?: string;
}) {
  const [sharing, setSharing] = useState(false);

  const handleShare = async () => {
    setSharing(true);
    triggerHaptic("light");
    try {
      const link = await createShareLink({ data: { kind, docId } });
      const url = `${window.location.origin}${link.path}`;

      const nav = typeof window !== "undefined" ? window.navigator : undefined;

      if (nav && "share" in nav && typeof nav.share === "function") {
        await nav.share({
          title,
          text: `Official Touchline Document: ${title}`,
          url,
        });
        triggerHaptic("success");
      } else if (nav && "clipboard" in nav && nav.clipboard?.writeText) {
        await nav.clipboard.writeText(url);
        triggerHaptic("success");
        import("sonner").then(({ toast }) => toast.success("Document link copied to clipboard!"));
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        import("sonner").then(({ toast }) => toast.error("Could not share document"));
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <Button
      variant="ghost"
      onClick={() => void handleShare()}
      disabled={sharing}
      className={`inline-flex items-center gap-1.5 ${className}`}
      title="Share document directly via WhatsApp or phone apps"
    >
      <Share2 className="size-4 text-action" />
      <span>{sharing ? "Preparing…" : "Share"}</span>
    </Button>
  );
}
