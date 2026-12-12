import { lignes } from './cua.js'

export const LIBELLES_CATEGORIE = {
  sait: 'Sait', hesite: 'Hésite', confond: 'Confond', ne_sait_pas: 'Ne sait pas',
}

/** Champs de contexte IA issus de la préamorce (toujours présents en mode IA). */
export function champsPreamorce(preamorce, freins) {
  return {
    notions: preamorce?.notions ?? [],
    mots_obstacles: preamorce?.motsObstacles ?? [],
    comptages: preamorce?.comptages ?? {},
    notes: preamorce?.notes ?? {},
    freins: lignes(freins ?? '').join(' ; '),
  }
}

/** Ligne d'ancrage d'une proposition : notion, catégorie, effet. */
export function ligneAncrage(ancrage, notions) {
  if (!ancrage) return null
  const notion = notions?.find(n => n.id === ancrage.notion_id)?.libelle ?? ancrage.notion_id
  return { notion, categorie: LIBELLES_CATEGORIE[ancrage.categorie] ?? ancrage.categorie, effet: ancrage.effet }
}

export const MESSAGE_ECHEC_TECHNIQUE =
  "La génération n'a pas abouti : réponse de l'IA incomplète ou mal formée à plusieurs reprises. Relancez ; si cela se répète, raccourcissez la description de la classe."

export const MESSAGE_ECHEC =
  "Les propositions restent trop proches de celles d'une autre classe. Ajoutez une précision dans « Description de la classe », « Freins d'accrochage » ou les notes du comptage, puis relancez."
