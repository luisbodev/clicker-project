"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { completeAccountCallback } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { errorMessage } from "./ui-utils";

export default function AccountCallback() {
  const completion = useRef<Promise<void> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    // El código es de un solo uso, también cuando Strict Mode repite el efecto.
    completion.current ??= completeAccountCallback();
    completion.current.then(
      () => {
        if (active) window.location.replace("/solicitudes");
      },
      (cause) => {
        if (active) setError(errorMessage(cause, "No pudimos confirmar este enlace. Volvé a ingresar a Clicker."));
      },
    );
    return () => { active = false; };
  }, []);

  return (
    <>
      <p className="eyebrow">ACCESO A CLICKER</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        {error ? "No pudimos confirmar tu acceso." : "Confirmando tu acceso"}
      </h1>
      {error ? (
        <>
          <div className="inline-message message-error" role="alert"><p>{error}</p></div>
          <Button asChild className="button button-navy mt-5">
            <Link href="/acceso" replace><ArrowLeft size={17} aria-hidden="true" /> Volver a Acceso</Link>
          </Button>
        </>
      ) : (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 size={18} className="spin" aria-hidden="true" /> Revisando el enlace…
        </p>
      )}
    </>
  );
}
