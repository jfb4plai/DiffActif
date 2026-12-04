/** Pictogrammes originaux des trois principes. Décoratifs : le libellé les accompagne toujours. */
const TRACES = {
  // Une même information sous deux formes : page de texte et schéma.
  representation: 'M3 4h10v16H3z M6 8h4 M6 12h4 M6 16h4 M18 6a3 3 0 1 0 0.01 0 M18 12v3 M15 15h6v5h-6z',
  // Deux façons de répondre : une bulle (oral) et un crayon (écrit).
  action_expression: 'M3 4h11v8H8l-4 4v-4H3z M13 21l1-4 6-6 3 3-6 6z',
  // Un chemin vers un but.
  engagement: 'M3 20c4 0 4-6 8-6s3-3 6-3 M17 11V3 M17 3h5l-2 2.5 2 2.5h-5',
}

export default function IconePilier({ id, className = 'w-8 h-8' }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} text-jfb-rose`} fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={TRACES[id]} />
    </svg>
  )
}
