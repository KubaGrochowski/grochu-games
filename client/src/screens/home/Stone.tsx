/** Kamyk, na którym stoi duży groszek (Polana, Szafa). */
export function Stone() {
  return (
    <svg className="polana__stone" viewBox="0 0 140 40" aria-hidden="true">
      <ellipse cx="70" cy="26" rx="66" ry="13" fill="rgba(0,0,0,0.35)" />
      <path
        d="M10 22 Q14 6 46 5 Q70 0 98 5 Q128 8 130 22 Q122 32 70 32 Q18 32 10 22 Z"
        fill="#4a4858"
        stroke="var(--outline)"
        strokeWidth="2.5"
      />
      <path d="M22 15 Q46 8 74 9" stroke="#6b6880" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
