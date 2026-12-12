/**
 * Référentiel CUA 3.0 (CAST, 30 juillet 2024) : 3 principes, 9 lignes directrices,
 * 35 considérations. Source : « UDL Guidelines 3.0: Rationale for Updates » (CAST).
 * Les codes (1.1 à 9.4) sont ceux du CAST ; les formulations sont originales (le CAST
 * sert de cadre, ses énoncés ne sont ni copiés ni traduits). Source hors corpus RISS.
 * Note : le CAST parle de « considérations », plus de « checkpoints » : ce n'est pas une
 * liste à cocher mais un réservoir de pistes à combiner selon l'objectif.
 */

// Famille de chaque principe : lignes directrices 1-3, 4-6, 7-9.
export const FAMILLES_CUA30 = {
  representation: [1, 2, 3],
  action_expression: [4, 5, 6],
  engagement: [7, 8, 9],
}

export const CONSIDERATIONS_CUA30 = [
  // Représentation : le quoi
  { code: '1.1', ligne: 1, repere: "Laisser chacun ajuster l'affichage (taille, police, interligne, contraste, rythme)" },
  { code: '1.2', ligne: 1, repere: "Combiner plusieurs voies pour percevoir l'information (voir, entendre, toucher), sans faire de l'une la voie normale" },
  { code: '1.3', ligne: 1, repere: "Montrer des personnes, métiers et cultures dans lesquels les élèves peuvent se reconnaître, sans stéréotype" },
  { code: '2.1', ligne: 2, repere: 'Clarifier le vocabulaire, les symboles et les tournures de phrases' },
  { code: '2.2', ligne: 2, repere: 'Aider à décoder les textes, les notations et les symboles' },
  { code: '2.3', ligne: 2, repere: "Cultiver la compréhension et le respect entre langues et variétés de langue, la langue d'origine étant un atout" },
  { code: '2.4', ligne: 2, repere: 'Repérer les biais cachés dans les mots, exemples et symboles utilisés' },
  { code: '2.5', ligne: 2, repere: 'Illustrer par plusieurs médias (schéma, image, geste, manipulation, exemple concret)' },
  { code: '3.1', ligne: 3, repere: "Inviter les élèves à relier eux-mêmes leurs acquis et leur vécu au nouvel apprentissage, sans partir de ce qui manque" },
  { code: '3.2', ligne: 3, repere: "Faire explorer et découvrir les régularités, traits décisifs et relations, pas seulement les souligner" },
  { code: '3.3', ligne: 3, repere: "Ouvrir plusieurs manières de donner du sens (récit, cas concret, travail collectif, pas seulement l'abstrait)" },
  { code: '3.4', ligne: 3, repere: 'Préparer le transfert vers d\'autres situations' },
  // Action et expression : le comment
  { code: '4.1', ligne: 4, repere: 'Varier et respecter les façons de répondre, de se déplacer et de naviguer' },
  { code: '4.2', ligne: 4, repere: "Rendre accessibles supports, outils et aides techniques : un document numérique n'est pas accessible par défaut" },
  { code: '5.1', ligne: 5, repere: 'Accepter plusieurs médias pour s\'exprimer (oral, dessin, écrit, maquette, numérique)' },
  { code: '5.2', ligne: 5, repere: "Offrir plusieurs outils pour construire, composer, explorer, créer" },
  { code: '5.3', ligne: 5, repere: "Construire l'aisance par la pratique et l'évaluation formative, avec un soutien qui diminue, sans niveaux d'exigence différents" },
  { code: '5.4', ligne: 5, repere: "Repérer les biais qui valorisent certaines façons de s'exprimer (l'écrit n'est pas supérieur à l'oral ou au geste)" },
  { code: '6.1', ligne: 6, repere: 'Aider à se fixer des buts qui ont du sens' },
  { code: '6.2', ligne: 6, repere: 'Anticiper les obstacles et planifier la démarche' },
  { code: '6.3', ligne: 6, repere: "Organiser l'information et les ressources" },
  { code: '6.4', ligne: 6, repere: 'Donner des moyens de suivre sa propre progression' },
  // Engagement : le pourquoi
  { code: '7.1', ligne: 7, repere: 'Offrir des choix réels, pour chacun et pour le groupe' },
  { code: '7.2', ligne: 7, repere: 'Rendre la tâche utile, pertinente et authentique pour ces élèves-là' },
  { code: '7.3', ligne: 7, repere: 'Laisser une place au plaisir et au jeu' },
  { code: '7.4', ligne: 7, repere: "Donner du sens : ancrer dans la vie quotidienne et les idées répandues, demander aux élèves ce qui les touche ou les menace" },
  { code: '8.1', ligne: 8, repere: "Donner un sens et un but clairs à l'objectif, aussi du point de vue des élèves" },
  { code: '8.2', ligne: 8, repere: "Ajuster défi et soutien, sans jamais baisser l'exigence" },
  { code: '8.3', ligne: 8, repere: 'Faire travailler ensemble, avec une vraie interdépendance' },
  { code: '8.4', ligne: 8, repere: "Créer un sentiment d'appartenance au groupe" },
  { code: '8.5', ligne: 8, repere: 'Donner un retour qui dit quoi faire ensuite' },
  { code: '9.1', ligne: 9, repere: 'Reconnaître attentes, croyances et motivations, celles des élèves comme les siennes' },
  { code: '9.2', ligne: 9, repere: 'Développer la conscience de soi et des autres' },
  { code: '9.3', ligne: 9, repere: 'Prévoir un temps de réflexion, individuel et collectif' },
  { code: '9.4', ligne: 9, repere: 'Cultiver l\'empathie et la réparation après un conflit' },
]

export const CODES_CUA30 = CONSIDERATIONS_CUA30.map((c) => c.code)

/** Niveaux de la taxonomie de Bloom révisée, du plus simple au plus exigeant. */
export const NIVEAUX_BLOOM = ['memoriser', 'comprendre', 'appliquer', 'analyser', 'evaluer', 'creer']
export const LIBELLES_BLOOM = {
  memoriser: 'Mémoriser', comprendre: 'Comprendre', appliquer: 'Appliquer',
  analyser: 'Analyser', evaluer: 'Évaluer', creer: 'Créer',
}

const parCode = new Map(CONSIDERATIONS_CUA30.map((c) => [c.code, c]))
export const repereCua30 = (code) => parCode.get(code)?.repere ?? null

/** Bloc de référentiel injecté dans le prompt, groupé par principe. */
export function blocReferentielCua30() {
  const titres = { representation: 'Représentation', action_expression: 'Action et expression', engagement: 'Engagement' }
  return Object.entries(FAMILLES_CUA30).map(([pilier, lignes]) =>
    `${titres[pilier]} :\n` + CONSIDERATIONS_CUA30.filter((c) => lignes.includes(c.ligne)).map((c) => `  ${c.code} ${c.repere}`).join('\n'),
  ).join('\n')
}

/**
 * Ids des propositions dont le cadrage CUA 3.0 est inutilisable : aucune considération,
 * code inconnu, code d'un autre principe, niveau de Bloom absent ou inconnu,
 * ou accès pour les élèves à besoins spécifiques vide.
 */
export function validerCua30(propositions) {
  const liste = Array.isArray(propositions) ? propositions : Object.values(propositions ?? {}).flat()
  return liste
    .filter((p) => {
      const codes = p?.considerations
      if (!Array.isArray(codes) || codes.length < 1 || codes.length > 3) return true
      const lignes = FAMILLES_CUA30[p.pilier]
      if (!lignes) return true
      for (const code of codes) {
        const c = parCode.get(code)
        if (!c || !lignes.includes(c.ligne)) return true
      }
      if (!NIVEAUX_BLOOM.includes(p.bloom)) return true
      return typeof p.acces_ebs !== 'string' || !p.acces_ebs.trim()
    })
    .map((p) => p.id)
}

/**
 * Retire les codes étrangers au principe de la proposition (le modèle en glisse parfois un
 * d'une autre famille) et garde au plus 3 codes. Une proposition sans aucun code valable
 * restera invalide pour `validerCua30`. Renvoie un nouveau lot (objet par principe).
 */
export function nettoyerCua30(lot) {
  const out = {}
  for (const [pilier, liste] of Object.entries(lot ?? {})) {
    const lignes = FAMILLES_CUA30[pilier] ?? []
    out[pilier] = (liste ?? []).map((p) => ({
      ...p,
      considerations: Array.isArray(p?.considerations)
        ? [...new Set(p.considerations)].filter((c) => lignes.includes(parCode.get(c)?.ligne)).slice(0, 3)
        : p?.considerations,
      // Le niveau visé est celui du dernier palier : on ne le redemande pas au modèle.
      ...(NIVEAUX_BLOOM.includes(p?.progression?.at?.(-1)?.bloom) ? { bloom: p.progression.at(-1).bloom } : {}),
    }))
  }
  return out
}

// Verbe d'objectif → niveau (taxonomie révisée d'Anderson et Krathwohl, 2001 ; hors corpus RISS).
// « distinguer » est un processus d'analyse, « classer » un processus de compréhension.
const VERBES_BLOOM = [
  ['creer', 'concevoir|produire|inventer|élaborer|créer'],
  ['evaluer', 'évaluer|juger|critiquer|argumenter|défendre'],
  ['analyser', 'analyser|distinguer|différencier|comparer|organiser|décomposer'],
  ['appliquer', 'appliquer|utiliser|réaliser|calculer|résoudre|exécuter'],
  ['comprendre', 'comprendre|expliquer|décrire|classer|résumer|interpréter|illustrer'],
  ['memoriser', 'nommer|citer|reconnaître|mémoriser|restituer|identifier|lister'],
]

/** Niveau exigé par le premier verbe d'action reconnu dans l'objectif, sinon undefined. */
export function niveauDepuisObjectif(objectif) {
  const t = String(objectif ?? '')
  let meilleur
  for (const [niveau, verbes] of VERBES_BLOOM) {
    const m = new RegExp(`(?<!\\p{L})(?:${verbes})(?!\\p{L})`, 'iu').exec(t)
    if (m && (!meilleur || m.index < meilleur.index)) meilleur = { niveau, index: m.index }
  }
  return meilleur?.niveau
}
