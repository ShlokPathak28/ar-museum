/**
 * One line icon per way of looking at an object, drawn in the site's own
 * vocabulary: 3D is a cube you can turn, AR is the scan bracket around an object
 * set down on a floor, VR is a sphere you stand inside. Decorative: the label
 * next to each one already says what it is.
 */
type Mode = "3D" | "AR" | "VR";

export default function ModeIcon({ mode }: { mode: string }) {
  const common = {
    "aria-hidden": true,
    viewBox: "0 0 40 40",
    className: "h-10 w-10 text-oxblood",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (mode as Mode) {
    case "3D":
      return (
        <svg {...common}>
          {/* a cube, with an arrow circling it */}
          <path d="M20 9 30 14.5v11L20 31 10 25.5v-11Z" />
          <path d="M10 14.5 20 20l10-5.5M20 20v11" />
          <path d="M6 28c2.5 5 8 8 14 8s11.5-3 14-8" strokeDasharray="1 3" />
          <path d="m33 31 1-4.2-4.1 1.1" />
        </svg>
      );
    case "AR":
      return (
        <svg {...common}>
          {/* scan brackets around an object standing on a floor line */}
          <path d="M5 13V5h8M27 5h8v8M35 27v8h-8M13 35H5v-8" />
          <path d="M15 14h10l2 4v8H13v-8Z" />
          <path d="M13 18h14" />
          <path d="M9 30h22" strokeDasharray="1 3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          {/* a sphere with a horizon and a meridian: a room you stand inside */}
          <circle cx="20" cy="20" r="14" />
          <ellipse cx="20" cy="20" rx="14" ry="5" />
          <ellipse cx="20" cy="20" rx="5" ry="14" />
          <circle cx="20" cy="20" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}
