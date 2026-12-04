/**
 * Séquence CUA : textes et règles utilisés sans appel à l'IA.
 * Fonctions pures (testées par scripts/test-cua.mjs).
 */

export const PILIERS_CUA = [
  {
    id: 'representation',
    label: 'Représentation',
    classe: 'Pour comprendre',
    question: 'Sous quelles formes allez-vous présenter le contenu ?',
    placeholder: 'Ex : le texte lu à voix haute par moi, avec les mots-clés au tableau',
    aide: 'Une proposition par ligne ajoutée. Elle apparaît dans la séquence telle que vous l\'écrivez.',
  },
  {
    id: 'action_expression',
    label: 'Action et expression',
    classe: 'Pour montrer ce que j\'ai appris',
    question: 'Comment les élèves pourront-ils s\'exercer et montrer ce qu\'ils ont appris ?',
    placeholder: 'Ex : expliquer à l\'oral à un camarade, ou écrire cinq lignes',
    aide: 'Chaque façon proposée doit pouvoir être évaluée avec les mêmes critères de réussite.',
  },
  {
    id: 'engagement',
    label: 'Engagement',
    classe: 'Pour me lancer et tenir',
    question: 'Qu\'allez-vous prévoir pour que chacun entre dans la tâche et la poursuive ?',
    placeholder: 'Ex : partir d\'un message reçu cette semaine par un élève volontaire',
    aide: 'Un choix proposé aux élèves, un lien avec leur vécu ou un repère pour persévérer.',
  },
]

/** Formulations originales (CAST sert de cadre, ses énoncés ne sont ni copiés ni traduits). */
export const BANQUE_CUA = {
  representation: [
    'Dire la consigne et la laisser écrite au tableau pendant toute la tâche',
    'Montrer un exemple terminé et le commenter à voix haute',
    'Accompagner le texte d\'un schéma construit devant la classe',
    'Préparer les mots difficiles avec leur sens avant de commencer',
    'Proposer le même document en version papier et en version audio',
  ],
  action_expression: [
    'Au choix : répondre par écrit ou expliquer oralement',
    'Au choix : réaliser un schéma légendé ou un texte court',
    'Laisser une liste des étapes à cocher pendant le travail',
    'Permettre un premier essai commenté avant la production finale',
    'Mettre les outils habituels de la classe à disposition de tous',
  ],
  engagement: [
    'Annoncer à quoi servira ce qui est appris, avec un exemple proche des élèves',
    'Laisser choisir entre deux sujets qui demandent le même travail',
    'Laisser choisir de travailler seul ou en binôme',
    'Découper la tâche en étapes et faire le point après chacune',
    'Finir par une courte question : qu\'est-ce qui m\'a aidé ?',
  ],
}

const lignes = (texte) => String(texte ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
const puces = (liste) => liste.map((l) => `- ${l}`).join('\n')

export { lignes }

/** propositions = { representation: [..], action_expression: [..], engagement: [..] } */
export const piliersComplets = (propositions) =>
  PILIERS_CUA.every((p) => (propositions[p.id] ?? []).some((t) => t.trim()))

/** Texte de départ d'une séquence construite sans IA. */
export function assemblerSequence({ objectif, tache, criteres, nbSeances, propositions }) {
  const blocs = PILIERS_CUA.map((p) =>
    `${p.label}\n${puces((propositions[p.id] ?? []).map((t) => t.trim()).filter(Boolean))}`)
  return [
    `Objectif commun : ${objectif.trim()}`,
    `Tâche commune : ${tache.trim()}`,
    `Nombre de séances : ${nbSeances}`,
    `Critères de réussite, identiques quel que soit le choix :\n${puces(lignes(criteres))}`,
    ...blocs,
  ].join('\n\n')
}

/** Ajoute les critères à une séquence générée, quoi que l'IA ait écrit. */
export const avecCriteres = (texte, criteres) =>
  `${texte.trim()}\n\nCritères de réussite, identiques quel que soit le choix :\n${puces(lignes(criteres))}`
