// Flat drawings in the brand colors, made for the prototype. All decoration, so screen readers skip them.
const ICONS = {
  pulse: "M3 12h4l2.5-6 4 12 2.5-6h5",
  cross: "M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z",
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  steps: "M4 19h5v-5h5V9h6M16 5l4 4-4 4",
  mic: "M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  book: "M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5zM12 7v12",
} as const;
export type Icon = keyof typeof ICONS;

export function Tile({ icon }: { icon: Icon }) {
  return (
    <span className="ct-tile" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg>
    </span>
  );
}

// Steps going up to an open door: the next job.
export function PathArt() {
  return (
    <svg className="ct-art" viewBox="0 0 240 172" aria-hidden="true">
      <circle cx="184" cy="58" r="56" fill="#def7f5" />
      <path d="M172 76V20a6 6 0 0 1 6-6h36a6 6 0 0 1 6 6v56z" fill="#0e1225" />
      <path d="M179 21h34v55h-34z" fill="#fff" />
      <path d="M179 21l22 8v55l-22-8z" fill="#00b4a6" />
      <circle cx="195" cy="56" r="2.5" fill="#fff" />
      <path d="M0 172v-28a8 8 0 0 1 8-8h48v36z" fill="#00b4a6" />
      <path d="M52 172v-48a8 8 0 0 1 8-8h48v56z" fill="#2563eb" />
      <path d="M104 172v-68a8 8 0 0 1 8-8h48v76z" fill="#364ae2" />
      <path d="M156 172V84a8 8 0 0 1 8-8h68a8 8 0 0 1 8 8v88z" fill="#5b4bdb" />
      <path d="M72 116V84a14 14 0 0 1 28 0v32h-11V98h-6v18z" fill="#008075" />
      <path d="M97 80l14 12" fill="none" stroke="#008075" strokeWidth="7" strokeLinecap="round" />
      <circle cx="86" cy="57" r="10" fill="#0e1225" />
      <circle cx="78" cy="51" r="5" fill="#0e1225" />
      <path d="M86 80v8M82 84h8" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
