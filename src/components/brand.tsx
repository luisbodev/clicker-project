import Link from "next/link";

export function RouteMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="38"
      height="38"
      viewBox="0 0 38 38"
      fill="none"
      aria-hidden="true"
    >
      <rect width="38" height="38" rx="12" fill="currentColor" />
      <path
        d="M11 27V19.5C11 17.01 13.01 15 15.5 15H22.5C24.99 15 27 12.99 27 10.5V10"
        stroke="#d0ef8d"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="11" cy="27" r="3.5" fill="#d0ef8d" />
      <path
        d="M22.5 10H27V14.5"
        stroke="#d0ef8d"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand${footer ? " brand-footer" : ""}`}
      aria-label="Clicker, ir al inicio"
    >
      <RouteMark />
      <span>clicker<span className="brand-period">.</span></span>
    </Link>
  );
}
