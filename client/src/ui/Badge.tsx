/** Czerwona, pulsująca kropka z liczbą na rogu ikony/zakładki. */
export function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="badge num" aria-label={`${count} nowych`}>
      {count > 99 ? '99+' : count}
    </span>
  );
}
