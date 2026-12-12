/**
 * Fiche élève et vérification des acquis : l'IA rédige, le code contrôle (mise en page, Bloom,
 * critères de réussite) et fait vérifier les faits. Une seule reprise ; le reste est montré à
 * l'enseignant, jamais corrigé en silence.
 */
import { validerSupport, activitesDeVerification } from './support.js'
import { LIBELLES_BLOOM, niveauDepuisObjectif } from './cua30.js'

export const LIMITE_CHAPITRE = 30000
const NIVEAUX_TESTABLES = ['memoriser', 'comprendre', 'appliquer', 'analyser', 'evaluer']

/** Du plus simple au niveau visé. « Créer » ne se teste pas ici : on s'arrête à « Évaluer ». */
export function niveauxAttendus(bloom) {
  if (bloom === 'creer') return [...NIVEAUX_TESTABLES]
  const rang = NIVEAUX_TESTABLES.indexOf(bloom)
  return NIVEAUX_TESTABLES.slice(0, rang < 0 ? 2 : rang + 1)
}

function lireJson(texte) {
  try {
    return JSON.parse(String(texte).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
  } catch {
    return null
  }
}

const sontDesListes = (objet, cles) => cles.every((c) => Array.isArray(objet?.[c]))
const lireFiche = (j) => (Array.isArray(j?.activites) && j.activites.every((a) => sontDesListes(a, ['consignes', 'blocs'])) ? j : null)
const lireVerification = (j) => (Array.isArray(j?.parties) && j.parties.every((p) => p?.consigne && sontDesListes(p, ['questions', 'reponses'])) ? j : null)

const aplatir = (t) => String(t ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

function criteresAbsents(fiche, criteres) {
  const tout = aplatir(fiche.activites.flatMap((a) => [a.titre, ...a.consignes.map((c) => `${c.verbe} ${c.texte}`),
    ...a.blocs.flatMap((b) => [b.texte, ...(b.items ?? []), ...(b.colonnes ?? [])])]).join(' ').replace(/\*\*/g, ''))
  return String(criteres ?? '').split(/[\n;]+/).map((c) => c.trim()).filter((c) => aplatir(c) && !tout.includes(aplatir(c)))
}

function motifsFiche(fiche, context) {
  return [...validerSupport(fiche), ...criteresAbsents(fiche, context.criteres).map((c) => `Le critère de réussite « ${c} » n'est pas recopié sur la fiche.`)]
}

function motifsVerification(verification, attendus) {
  const presents = verification.parties.map((p) => p.niveau)
  const motifs = [
    ...attendus.filter((n) => !presents.includes(n)).map((n) => `Il manque la partie « ${LIBELLES_BLOOM[n]} ».`),
    ...presents.filter((n) => !attendus.includes(n)).map((n) => `La partie « ${LIBELLES_BLOOM[n] ?? n} » dépasse le niveau visé.`),
  ]
  verification.parties.forEach((p, i) => {
    const ou = `Vérification, partie ${i + 1}`
    if (p.reponses.length !== p.questions.length) motifs.push(`${ou} : il faut une réponse attendue par question.`)
    if (p.questions.some((q) => q.type === 'choix' && !(q.options?.length >= 2))) motifs.push(`${ou} : une question à choix a moins de deux réponses possibles.`)
    if (p.questions.some((q) => q.type === 'tableau' && !(q.lignes?.length && q.colonnes?.length))) motifs.push(`${ou} : un tableau est incomplet.`)
  })
  if (!motifs.length) motifs.push(...validerSupport({ activites: activitesDeVerification(verification) }))
  return motifs
}

const tronquee = async (appeler, action, context) => {
  try {
    return await appeler(action, context)
  } catch (e) {
    if (e?.code === 'troncature') return null
    throw e
  }
}

/** Génère, contrôle, reprend une fois. La reprise ne remplace la première version que si elle n'est pas pire. */
async function produire(appeler, action, context, lire, controler) {
  const essayer = async (ctx) => {
    const resultat = lire(lireJson(await tronquee(appeler, action, ctx)))
    return resultat && { resultat, motifs: controler(resultat) }
  }
  let retenu = await essayer(context)
  if (!retenu || retenu.motifs.length) {
    const autre = await essayer(retenu ? { ...context, retour: { precedent: retenu.resultat, motifs: retenu.motifs } } : context)
    if (autre && (!retenu || autre.motifs.length <= retenu.motifs.length)) retenu = autre
  }
  return retenu
}

/** Erreurs de fait, ou null si la vérification n'a pas abouti (la fiche n'est jamais perdue). */
async function verifierFaits(appeler, fiche, verification, { objectif, niveau, type_enseignement, matiere }) {
  const lot = {
    fiche: fiche.activites.map((a, i) => ({ id: `activite-${i + 1}`, ...a })),
    verification: (verification?.parties ?? []).map((p, i) => ({ id: `partie-${i + 1}`, ...p })),
  }
  let erreurs
  try {
    erreurs = lireJson(await appeler('support_verifier', { lot, objectif, niveau, type_enseignement, matiere }))?.erreurs
  } catch {
    return null
  }
  if (!Array.isArray(erreurs)) return null
  // Le relecteur écarte lui-même un doute qu'il lève ; une erreur dite « fausse » est toujours montrée.
  return erreurs.filter((e) => e?.retenue !== false || e?.gravite === 'fausse').map((e) => {
    const [, type, n] = /^(activite|partie)-(\d+)$/.exec(e?.id) ?? []
    const ou = type ? `, ${type === 'activite' ? 'Activité' : 'Vérification partie'} ${n}` : ''
    return `${e?.gravite === 'a_nuancer' ? 'À vérifier' : 'Erreur signalée'}${ou} : « ${e?.phrase} » : ${e?.correction}`
  })
}

export async function genererSupports({ appeler, context }) {
  const chapitre = String(context.chapitre ?? '').trim()
  if (!chapitre) throw new Error('Aucun texte de chapitre : ajoutez le cours avant de générer la fiche.')
  if (chapitre.length > LIMITE_CHAPITRE) {
    throw new Error(`Chapitre trop long (${chapitre.length} caractères, ${LIMITE_CHAPITRE} au maximum). Découpez-le et générez une fiche par partie.`)
  }

  const bloom = context.bloom || niveauDepuisObjectif(context.objectif)
  const complet = { ...context, bloom }
  const attendus = niveauxAttendus(bloom)

  const [fiche, verification] = await Promise.all([
    produire(appeler, 'support_eleve', complet, lireFiche, (f) => motifsFiche(f, context)),
    produire(appeler, 'verification_acquis', complet, lireVerification, (v) => motifsVerification(v, attendus)),
  ])
  if (!fiche) throw new Error("La fiche n'a pas pu être générée. Réessayez, ou découpez le chapitre.")

  const faits = await verifierFaits(appeler, fiche.resultat, verification?.resultat, context)
  const alertes = [...fiche.motifs, ...(verification?.motifs ?? [])]
  if (!verification) alertes.push("La vérification des acquis n'a pas pu être générée : relancez-la avant de distribuer la fiche.")
  if (!bloom) alertes.push("Niveau visé non reconnu dans l'objectif : la vérification s'arrête à « Comprendre ».")
  if (bloom === 'creer') alertes.push("La vérification s'arrête à « Évaluer » : la production créative s'observe en classe.")
  if (faits === null) alertes.push("La vérification des faits n'a pas abouti : relisez chaque affirmation.")
  else alertes.push(...faits)

  return { fiche: fiche.resultat, verification: verification?.resultat ?? null, alertes, faitsVerifies: faits !== null }
}
