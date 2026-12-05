/** OC Studio mark: two stacked character cards with a small star. */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="3" y="6" width="17" height="22" rx="4" fill="var(--accent-2)" transform="rotate(-8 11.5 17)" />
      <rect x="11" y="4" width="17" height="22" rx="4" fill="var(--accent)" />
      <circle cx="19.5" cy="12" r="3.2" fill="var(--paper)" />
      <path d="M14.5 22c.8-3 2.7-4.6 5-4.6s4.2 1.6 5 4.6" fill="none" stroke="var(--paper)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
