/**
 * Règles d'une fiche, sans dépendance au format d'export.
 */
import { TYPES_BLOC } from '../../api/_supportSchema.js'

/** Lignes d'Arial 14 en interligne 1,5 sur une page A4, en-tête et pied de page déduits. */
export const LIGNES_PAR_PAGE = 30
/** Largeur utile en pixels à 96 points par pouce : borne des images. */
export const LARGEUR_UTILE_PX = 680
const CARACTERES_PAR_LIGNE = 70

const nbLignes = (t) => Math.max(1, Math.ceil(String(t ?? '').replace(/\*\*/g, '').length / CARACTERES_PAR_LIGNE))
const somme = (l, f) => l.reduce((n, x) => n + f(x), 0)

/** Taille d'affichage d'une image ajoutée par l'enseignant, réduite à la largeur utile. */
export function tailleImage({ largeur, hauteur }) {
  const echelle = Math.min(1, LARGEUR_UTILE_PX / largeur)
  return { width: Math.round(largeur * echelle), height: Math.round(hauteur * echelle) }
}

const lignesDuBloc = (b) => {
  if (b.type === 'paragraphe') return nbLignes(b.texte)
  if (b.type === 'puces') return somme(b.items, nbLignes)
  // La case agrandie rehausse sa ligne : environ 1,4 ligne dans Word.
  if (b.type === 'cases') return Math.ceil(somme(b.items, nbLignes) * 1.5)
  if (b.type === 'banque') return nbLignes(`Mots à utiliser : ${b.items.join(' · ')}`)
  if (b.type === 'lignes') return (b.texte ? nbLignes(b.texte) : 0) + Math.ceil(Math.max(1, b.nombre) * 1.25)
  if (b.type === 'tableau') return Math.ceil((b.items.length + 1) * 1.2)
  return 0
}

/** Estimation volontairement large : Word fixe la pagination finale. */
export function estimerLignes(activite) {
  const image = activite.image ? Math.ceil(tailleImage(activite.image).height / 32) : 0
  return (activite.entete ? 2 : 0) + nbLignes(activite.titre) + image +
    somme(activite.consignes, (c) => nbLignes(`${c.verbe} ${c.texte}`)) + somme(activite.blocs, lignesDuBloc)
}

/** Anomalies à montrer à l'enseignant avant tout export. Liste vide : rien à signaler. */
export function validerSupport(fiche) {
  if (!fiche?.activites?.length) return ['La fiche ne contient aucune activité.']
  return fiche.activites.flatMap((a, i) => {
    const ou = `Activité ${i + 1}${a.titre ? ` « ${a.titre} »` : ''}`
    const anomalies = []
    if (!a.consignes?.length) anomalies.push(`${ou} : aucune consigne.`)
    else if (a.consignes.some((c) => !c.verbe?.trim())) anomalies.push(`${ou} : une consigne n'a pas de verbe d'action.`)
    else if (a.consignes.some((c) => !c.texte?.trim())) anomalies.push(`${ou} : une consigne est vide.`)
    for (const b of a.blocs ?? []) if (!TYPES_BLOC.includes(b.type)) anomalies.push(`${ou} : bloc de type inconnu « ${b.type} ».`)
    const lignes = estimerLignes({ ...a, consignes: a.consignes ?? [], blocs: a.blocs ?? [] })
    if (lignes > LIGNES_PAR_PAGE) anomalies.push(`${ou} : environ ${lignes} lignes, elle ne tient pas sur une page. Coupez-la en deux activités.`)
    return anomalies
  })
}

const vide = { texte: '', items: [], colonnes: [], nombre: 0 }
const blocsQuestion = (q) => {
  const enonce = { ...vide, type: 'paragraphe', texte: q.enonce }
  if (q.type === 'choix') return [enonce, { ...vide, type: 'cases', items: q.options }]
  if (q.type === 'tableau') return [enonce, { ...vide, type: 'tableau', items: q.lignes, colonnes: q.colonnes }]
  return [enonce, { ...vide, type: 'lignes', nombre: 1 }]
}

/** La vérification devient des activités ordinaires : mêmes règles de mise en page. */
export function activitesDeVerification(verification) {
  return (verification?.parties ?? []).map((p, i) => ({
    ...(i === 0 ? { entete: 'Je vérifie ce que j\'ai appris', nouvellePage: true } : {}),
    titre: p.titre,
    consignes: [p.consigne],
    blocs: [
      ...p.questions.flatMap(blocsQuestion),
      { ...vide, type: 'paragraphe', texte: 'Sûr de moi ?  ☐ oui  ☐ un peu  ☐ non' },
    ],
  }))
}
