import { PILIERS_CUA } from './cua.js'

/** Catégories de réponse au pré-test, par élève. */
export const CATEGORIES = ['sait', 'hesite', 'confond', 'ne_sait_pas']

const entierPositif = (n) => Number.isInteger(n) && n >= 0
const total = (c) => CATEGORIES.reduce((s, k) => s + (c?.[k] ?? 0), 0)

/**
 * Verrou avant toute amorce IA : chaque notion clé doit avoir un comptage non nul,
 * et chaque total doit correspondre au nombre d'élèves présents.
 */
export function verrouPreamorce(notions, comptages, presents) {
  const erreurs = []
  const manquantes = []
  if (!Number.isInteger(presents) || presents <= 0) {
    erreurs.push("Le nombre d'élèves présents doit être un entier positif.")
  }
  for (const n of notions) {
    const c = comptages?.[n.id]
    const valide = c && CATEGORIES.every((k) => entierPositif(c[k]))
    if (c && !valide) {
      erreurs.push(`Les comptages de « ${n.libelle} » doivent être des entiers positifs ou nuls.`)
      continue
    }
    const t = valide ? total(c) : 0
    if (n.cle && t === 0) {
      manquantes.push(n.libelle)
      erreurs.push(`La notion clé « ${n.libelle} » n'a pas de comptage.`)
      continue
    }
    if (valide && t > 0 && Number.isInteger(presents) && presents > 0 && t !== presents) {
      erreurs.push(`Pour « ${n.libelle} », le total (${t}) ne correspond pas au nombre d'élèves présents (${presents}).`)
    }
  }
  return { ok: erreurs.length === 0, manquantes, erreurs }
}

/** Comptages « miroir » (contrôle anti-complaisance) : total conservé, sans modifier l'entrée. */
export function comptagesMiroir(notions, comptages) {
  const out = {}
  for (const n of notions) {
    const c = comptages?.[n.id]
    if (!c) continue
    const t = total(c)
    const versNeSaitPas = ((c.sait ?? 0) + (c.hesite ?? 0)) * 2 >= t
    out[n.id] = { sait: 0, hesite: 0, confond: 0, ne_sait_pas: 0 }
    out[n.id][versNeSaitPas ? 'ne_sait_pas' : 'sait'] = t
  }
  return out
}

/** Propositions : objet { [pilierId]: [...] } ou tableau à plat avec champ `pilier`. */
const parPilier = (propositions) => (pid) =>
  Array.isArray(propositions)
    ? propositions.filter((p) => p?.pilier === pid)
    : propositions?.[pid] ?? []

const aplatir = (propositions) =>
  Array.isArray(propositions) ? propositions : Object.values(propositions ?? {}).flat()

/** Exactement 3 propositions par pilier. */
export function lotBienForme(propositions) {
  const get = parPilier(propositions)
  return PILIERS_CUA.every((p) => get(p.id).length === 3)
}

/** Ids des propositions dont l'ancrage ne repose pas sur un comptage réel. */
export function validerAncrage(propositions, notions, comptages) {
  const ids = new Set(notions.map((n) => n.id))
  return aplatir(propositions)
    .filter((p) => {
      const a = p?.ancrage
      if (!a || !ids.has(a.notion_id)) return true
      if (!CATEGORIES.includes(a.categorie)) return true
      if (!(comptages?.[a.notion_id]?.[a.categorie] > 0)) return true
      return typeof a.effet !== 'string' || !a.effet.trim()
    })
    .map((p) => p.id)
}
