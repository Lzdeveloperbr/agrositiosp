import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { linkIndicarWhatsApp } from "@/lib/indicar";

/** Botão "Indicar pelo WhatsApp": abre o WhatsApp com uma mensagem pronta e o link do site. */
export function IndicarWhatsApp({
  className,
  variant = "outline",
}: {
  className?: string;
  variant?: "outline" | "default" | "ghost";
}) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => setHref(linkIndicarWhatsApp(window.location.origin)), []);
  return (
    <Button asChild variant={variant} className={className}>
      <a href={href ?? "#"} target="_blank" rel="noreferrer" aria-disabled={!href}>
        <Share2 className="h-4 w-4" /> Indicar para outro produtor
      </a>
    </Button>
  );
}
