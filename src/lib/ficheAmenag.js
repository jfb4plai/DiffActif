/**
 * Lecture d'une fiche AménagActif (PDF « classe » ou « élève »). Fonctions pures.
 *
 * Entrée : les éléments de texte positionnés du PDF (voir lireFiche.js).
 * Sortie : UNIQUEMENT les aménagements et le contexte de classe.
 * La liste des élèves, les référents, les statuts, la colonne des noms et les
 * commentaires ne sont jamais restitués. Les prénoms lus servent seulement à
 * signaler leur présence dans un texte conservé (`noms`, jamais envoyé).
 *
 * Les positions dépendent de la mise en page d'AménagActif
 * (components/fiche/FicheClasseView.jsx et FicheEleveView.jsx).
 */

const RE_TITRE_AU = /^AU applicable/i
const RE_TITRE_AR = /^AR spécifiques/i
const RE_TITRE_ELEVE = /^Aménagements de (.+?)\s*:?$/i
const RE_CONTEXTE = /^Contexte de la classe/i
const RE_COMMENTAIRE = /^Commentaires?\b/i
const RE_PIED = /Édité le|Page \d+\s*\/\s*\d+/

/** Regroupe les éléments {page, x, y, w, h, str} en lignes, de haut en bas. */
export function enLignes(items) {
  const utiles = items
    .filter((i) => i.str.trim())
    .sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  const lignes = []
  for (const it of utiles) {
    const l = lignes[lignes.length - 1]
    if (l && l.page === it.page && Math.abs(l.y - it.y) <= 3) l.items.push(it)
    else lignes.push({ page: it.page, y: it.y, items: [it] })
  }
  return lignes
    .map((l) => {
      l.items.sort((a, b) => a.x - b.x)
      return { ...l, ...resumer(l.items) }
    })
    .filter((l) => !(l.y < 40 && RE_PIED.test(l.texte)))
}

function resumer(items) {
  let texte = ''
  let fin = null
  for (const i of items) {
    // Espace ajouté seulement s'il y a un blanc visible entre deux fragments.
    if (fin !== null && i.x - fin > 1 && !texte.endsWith(' ')) texte += ' '
    texte += i.str
    fin = i.x + i.w
  }
  return {
    texte: texte.replace(/\s+/g, ' ').trim(),
    x: items[0]?.x ?? 0,
    droite: fin ?? 0,
    h: Math.max(0, ...items.map((i) => i.h)),
  }
}

/**
 * Découpe des lignes de listes à puces. Les puces sont des dessins, absents du texte :
 * une ligne ouvre un nouvel élément si elle commence par une majuscule ET que son
 * premier mot aurait tenu au bout de la ligne précédente (donc pas un retour forcé).
 */
function puces(lignes, bordPage) {
  if (!lignes.length) return []
  const bord = Math.max(bordPage, ...lignes.map((l) => l.droite))
  const sorties = []
  let prec = null
  for (const l of lignes) {
    const mot = l.texte.split(' ')[0]
    const largeurMot = (mot.length + 1) * ((l.droite - l.x) / Math.max(l.texte.length, 1))
    const nouveau = !prec || (/^[A-ZÀ-Ý]/.test(l.texte) && prec.droite + largeurMot <= bord + 2)
    if (nouveau) sorties.push(l.texte)
    else sorties[sorties.length - 1] += ' ' + l.texte
    prec = l
  }
  return sorties
}

const estTitreChapitre = (t) =>
  (/^\d{1,2}\.\s/.test(t) && t === t.toUpperCase()) || /^Aménagements complémentaires$/i.test(t)

/** Colonne de gauche du tableau des AR : une cellule = un aménagement. */
function cellulesAR(lignes) {
  const sorties = []
  let prec = null
  for (const l of lignes) {
    if (/^Aucun\.?$/.test(l.texte)) continue
    // Dans une cellule l'interligne vaut environ 1,5 × le corps ; entre deux cellules, plus de 2 ×.
    const suite = prec && prec.page === l.page && prec.y - l.y <= l.h * 2
    if (suite) sorties[sorties.length - 1] += ' ' + l.texte
    else sorties.push(l.texte)
    prec = l
  }
  return sorties.filter((t) => !estTitreChapitre(t))
}

function prenoms(liste) {
  return [...new Set(
    liste
      .flatMap((n) => n.split(/\s+/))
      .map((m) => m.replace(/[().,:;·]/g, ''))
      .filter((m) => m.length >= 2 && !/^(IPT|PAR|AR|AU)$/.test(m)),
  )]
}

/**
 * @returns {{ type: 'classe'|'eleve', contexte: string, au: string[], ar: string[], noms: string[] }}
 */
export function analyserFiche(items, largeurPage = 595) {
  const lignes = enLignes(items)
  if (!lignes.some((l) => /Aménagements Universels et Raisonnables/i.test(l.texte))) {
    throw new Error('Ce PDF n\'est pas reconnu comme une fiche AménagActif (titre absent). Un PDF scanné ou photographié ne peut pas être lu.')
  }
  if (lignes.some((l) => RE_TITRE_AR.test(l.texte))) return analyserClasse(lignes, largeurPage)
  if (lignes.some((l) => RE_TITRE_ELEVE.test(l.texte))) return analyserEleve(lignes, largeurPage)
  throw new Error('Fiche AménagActif non reconnue : ni fiche classe, ni fiche élève.')
}

function analyserClasse(lignes, largeurPage) {
  const marge = lignes.find((l) => RE_TITRE_AR.test(l.texte)).x
  const largeur = Math.max(...lignes.map((l) => l.droite))
  // La colonne des noms commence aux deux tiers du tableau.
  const seuilNoms = marge + (largeur - marge) * 0.64
  const contexte = []
  const au = []
  const ar = []
  const noms = []
  let zone = 'entete'
  let liste = []
  const viderListe = () => { au.push(...puces(liste, largeurPage - marge)); liste = [] }

  for (const l of lignes) {
    const enMarge = l.x <= marge + 3
    if (enMarge && RE_CONTEXTE.test(l.texte)) { zone = 'contexte'; continue }
    if (enMarge && RE_TITRE_AU.test(l.texte)) { zone = 'au'; continue }
    if (enMarge && RE_TITRE_AR.test(l.texte)) { viderListe(); zone = 'ar'; continue }
    if (enMarge && RE_COMMENTAIRE.test(l.texte)) { zone = 'fin'; continue }

    if (zone === 'entete') {
      const m = l.texte.match(/^Élèves?\s*:\s*(.*)$/)
      if (m) { noms.push(m[1]); zone = 'eleves' }
    } else if (zone === 'eleves') {
      if (/Référent/.test(l.texte)) zone = 'referents'
      else noms.push(l.texte)
    } else if (zone === 'contexte') {
      if (!/^Modifié le/.test(l.texte)) contexte.push(l.texte)
    } else if (zone === 'au') {
      // Titre d'un dispositif pour toute la classe : en marge, il clôt la liste en cours.
      if (enMarge) viderListe()
      else if (!/^Aucun aménagement universel/.test(l.texte)) liste.push(l)
    } else if (zone === 'ar') {
      const gauche = l.items.filter((i) => i.x < seuilNoms)
      noms.push(...l.items.filter((i) => i.x >= seuilNoms).map((i) => i.str))
      if (gauche.length) ar.push({ page: l.page, y: l.y, ...resumer(gauche) })
    }
  }
  viderListe()

  return { type: 'classe', contexte: contexte.join('\n'), au, ar: cellulesAR(ar), noms: prenoms(noms) }
}

function analyserEleve(lignes, largeurPage) {
  const titreEleve = lignes.find((l) => RE_TITRE_ELEVE.test(l.texte))
  const marge = titreEleve.x
  const au = []
  const ar = []
  const noms = [titreEleve.texte.match(RE_TITRE_ELEVE)[1]]
  let zone = null
  let liste = []
  const vider = () => {
    // Marges symétriques : le texte revient à la ligne près de (largeur de page − marge).
    if (zone === 'au') au.push(...puces(liste, largeurPage - marge))
    if (zone === 'ar') ar.push(...puces(liste, largeurPage - marge))
    liste = []
  }

  for (const l of lignes) {
    const enMarge = l.x <= marge + 3
    if (enMarge && RE_TITRE_AU.test(l.texte)) { vider(); zone = 'au'; continue }
    if (enMarge && RE_TITRE_ELEVE.test(l.texte)) { vider(); zone = 'ar'; continue }
    if (enMarge && RE_COMMENTAIRE.test(l.texte)) { vider(); zone = null; continue }
    if (!zone) continue
    // En marge : titre de chapitre ou de dispositif. En retrait : texte d'une puce.
    if (enMarge) vider()
    else if (l.x > marge + 8 && !/^Aucun aménagement/.test(l.texte)) liste.push(l)
  }
  vider()

  return { type: 'eleve', contexte: '', au, ar, noms: prenoms(noms) }
}

/** Prénoms ou noms de la fiche retrouvés dans un texte (mot entier). */
export function nomsDans(texte, noms) {
  return noms.filter((n) => {
    const motif = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^\\p{L}])${motif}($|[^\\p{L}])`, 'iu').test(texte)
  })
}

export const normaliser = (s) => s.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim()

/** Paires du catalogue AménagActif qui ne peuvent pas s'appliquer ensemble. */
const CONTRADICTIONS = [
  ['Utiliser des cartes mentales', 'Ne pas utiliser de carte mentale'],
  ['Utiliser du fluo pour mettre en évidence les éléments essentiels, les consignes et les mots clés', 'Ne pas utiliser de fluo'],
  ['Lire à voix haute', 'Ne jamais faire lire l’élève à voix haute'],
]

export function contradictions(libelles) {
  const presents = new Set(libelles.map(normaliser))
  return CONTRADICTIONS.filter(([a, b]) => presents.has(normaliser(a)) && presents.has(normaliser(b)))
}
