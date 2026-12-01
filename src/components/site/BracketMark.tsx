/** The scan-bracket mark shared by the header, the footer and the scan buttons. */
export default function BracketMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`shrink-0 text-brass-light ${className}`}>
      <path
        d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect x="9.5" y="9.5" width="5" height="5" fill="currentColor" />
    </svg>
  );
}
