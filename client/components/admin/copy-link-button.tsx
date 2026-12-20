"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Copies this site's origin + `path` to the clipboard. */
export function CopyLinkButton({ path, label }: { path: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(`Copied ${url}`);
      setTimeout(() => setCopied(false), 1_500);
    } catch {
      // Clipboard blocked (e.g. insecure context): show the URL so it can be copied by hand.
      window.prompt(`Copy the link to ${label}:`, url);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="h-8 px-2 text-muted-foreground"
      onClick={() => void copy()}
      aria-label={`Copy link to ${label}`}
      title="Copy link"
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
    </Button>
  );
}
