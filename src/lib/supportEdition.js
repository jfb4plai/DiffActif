/**
 * Ce que la page Supports fait de la fiche entre l'IA et le document : ce qui manque avant de
 * générer, nettoyage des champs modifiés, images ajoutées par l'enseignant, anomalies de page.
 */
import { validerSupport, activitesDeVerification } from './support.js'
import { NIVEAUX_BLOOM, niveauDepuisObjectif } from './cua30.js'

export const IMAGE_MAX_OCTETS = 1_000_000

/** Niveau visé : le verbe de l'objectif, sinon le plus exigeant des choix retenus, sinon ''. */
export function niveauVise(objectif, choix = []) {
  const rangs = choix.map((c) => NIVEAUX_BLOOM.indexOf(c.bloom)).filter((r) => r >= 0)
  return niveauDepuisObjectif(objectif) ?? (rangs.length ? NIVEAUX_BLOOM[Math.max(...rangs)] : '')
}

/** Saisies de la page à partir d'une séquence enregistrée (avec ou sans contexte). */
export function saisiesDepuisSequence(sequence) {
  const c = sequence?.contexte ?? {}
  const choix = c.choix ?? []
  return {
    matiere: sequence?.matiere ?? '', niveau: sequence?.niveau ?? '', type_enseignement: sequence?.type_enseignement ?? '',
    objectif: sequence?.objectif ?? '', criteres: c.criteres ?? '', chapitre: c.chapitre ?? '',
    bloom: c.bloom || niveauVise(sequence?.objectif, choix), choix, au: c.au ?? [],
  }
}

/** Tant qu'il manque quelque chose, aucun appel à l'IA. */
export function manques(s) {
  return [
    !s.chapitre.trim() && 'le texte du chapitre',
    !s.objectif.trim() && "l'objectif",
    !s.criteres.trim() && 'les critères de réussite',
    !s.bloom && 'le niveau de Bloom visé',
  ].filter(Boolean)
}

const pleines = (liste) => (liste ?? []).map((t) => String(t).trim()).filter(Boolean)
const consigne = (c) => ({ verbe: String(c.verbe ?? '').trim(), texte: String(c.texte ?? '').trim() })
const utile = (b) => b.type === 'lignes' || (b.type === 'paragraphe' ? b.texte : b.items.length > 0)

export function nettoyerFiche(fiche) {
  return {
    ...fiche,
    activites: fiche.activites.map((a) => ({
      ...a,
      consignes: a.consignes.map(consigne).filter((c) => c.verbe || c.texte),
      blocs: a.blocs.map((b) => ({ ...b, texte: String(b.texte ?? '').trim(), items: pleines(b.items), colonnes: pleines(b.colonnes) })).filter(utile),
    })),
  }
}

export function nettoyerVerification(verification) {
  if (!verification) return null
  const parties = verification.parties.map((p) => ({
    ...p,
    consigne: consigne(p.consigne),
    reponses: pleines(p.reponses),
    questions: p.questions.map((q) => ({ ...q, options: pleines(q.options), lignes: pleines(q.lignes), colonnes: pleines(q.colonnes) })),
  })).filter((p) => p.questions.length)
  return { parties }
}

/** Fiche telle qu'elle part dans Word : champs nettoyés, images décodées. */
export function ficheExportable(fiche) {
  const propre = nettoyerFiche(fiche)
  return {
    ...propre,
    activites: propre.activites.map((a) => (a.image
      ? { ...a, image: { ...a.image, data: Uint8Array.from(atob(a.image.data), (c) => c.charCodeAt(0)) } }
      : a)),
  }
}

/** Anomalies de mise en page, recalculées à chaque modification : elles bloquent l'export. */
export function anomalies(fiche, verification) {
  const parties = nettoyerVerification(verification)
  return [
    ...validerSupport(nettoyerFiche(fiche)),
    ...(parties?.parties.length
      ? validerSupport({ activites: activitesDeVerification(parties) }).map((m) => m.replace(/^Activité/, 'Vérification, partie'))
      : []),
  ]
}
