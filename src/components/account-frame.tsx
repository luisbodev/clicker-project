import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "./brand";

export default function AccountFrame({ children }: { children: ReactNode }) {
  return (
    <div className="clicker-app">
      <a href="#contenido-cuenta" className="skip-link">Saltar al contenido</a>
      <header className="site-header">
        <div className="page-container header-inner">
          <Brand />
          <Link href="/" className="text-link"><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio</Link>
        </div>
      </header>
      <main id="contenido-cuenta" tabIndex={-1} className="px-4 py-8 sm:py-14">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-5 sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
