/**
 * Séquence CUA en trois temps : questions → propositions → séquence.
 * Prompts et schémas de sortie utilisés par api/generate.js.
 */

import { ANCRAGE, SCHEMAS_SINGULARITE, systemExtraire, systemPreamorce, systemJuger } from './_singularite.js'

export const PILIERS = ['representation', 'action_expression', 'engagement']

const objet = (properties) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
})
const texte = (description) => ({ type: 'string', description })
const liste = (items, description) => ({ type: 'array', items, description })

const PROPOSITION = objet({
  titre: texte('6 mots maximum'),
  description: texte('Ce que font l\'enseignant et les élèves, 2 à 3 phrases'),
  materiel: texte('Matériel nécessaire, pris dans le matériel déclaré'),
  ancrage: ANCRAGE,
})

export const SCHEMAS_CUA = {
  cua_questions: objet({
    questions: liste(objet({
      question: texte('Une question courte, une seule information demandée'),
      pourquoi: texte('Ce que la réponse change dans les propositions, 1 phrase'),
    }), '0 à 4 questions'),
  }),
  cua_propositions: objet(Object.fromEntries(
    PILIERS.map((p) => [p, liste(PROPOSITION, 'Exactement 3 propositions')]),
  )),
  ...SCHEMAS_SINGULARITE,
}

export const MAX_TOKENS_CUA = {
  cua_questions: 900,
  cua_propositions: 8000,
  creer_sequence: 3000,
  cua_extraire: 1500,
  cua_preamorce: 2000,
  cua_juger: 1500,
}

const RESPECT = `Les aménagements universels (AU) valent pour toute la classe. L'activité est la même pour toute la classe, avec le même objectif et les mêmes critères de réussite ; seuls les chemins varient. N'écris aucune version par élève ou par profil. Ne désigne aucun élève et ne suppose aucun diagnostic.`

export function systemCua(action, base) {
  if (action === 'cua_questions') {
    return `${base}

Avant de proposer une séquence selon la Conception Universelle de l'Apprentissage, tu vérifies qu'il ne te manque rien.
Pose uniquement les questions dont la réponse changerait réellement les propositions : information absente, ambiguë, ou contradiction entre le contexte, le matériel et les aménagements.
Ne redemande jamais une information déjà donnée. Ne demande ni nom d'élève ni information médicale.
4 questions maximum. Si rien ne manque, renvoie une liste vide.
${RESPECT}`
  }
  if (action === 'cua_propositions') {
    return `${base}

Tu proposes, pour chacun des 3 principes de la Conception Universelle de l'Apprentissage, exactement 3 options différentes entre lesquelles l'enseignant choisira.
- representation : formes de présentation de l'information.
- action_expression : façons de s'exercer et de montrer ce qu'on a appris.
- engagement : façons de susciter et soutenir l'implication.
Les 3 options d'un principe permettent d'atteindre les mêmes critères de réussite, visent le même niveau d'exigence et diffèrent réellement par leur démarche.
Chaque option tient compte du niveau, de l'effectif, de l'organisation et du matériel déclarés. N'utilise aucun matériel non déclaré, hors papier et tableau si l'enseignant ne les exclut pas.
N'invente rien sur la classe. Ce qui est répondu « Je ne sais pas » reste inconnu.
Si la préamorce de la classe est fournie, chaque proposition porte un ancrage : elle cite une notion (notion_id), une catégorie dont le comptage est supérieur à zéro, et dit ce que ce comptage change dans la proposition (effet). Le notion_id de l'ancrage est obligatoirement l'un des identifiants écrits entre crochets dans le bloc « Préamorce de la classe » (par exemple n1), jamais un identifiant inventé ; la categorie est obligatoirement une catégorie dont le comptage est supérieur à zéro pour cette notion. Une proposition qui ne changerait pas si les comptages changeaient est à refuser.
${RESPECT}`
  }
  if (action === 'cua_extraire') return systemExtraire(base)
  if (action === 'cua_preamorce') return systemPreamorce(base)
  if (action === 'cua_juger') return systemJuger(base)
  return null
}

const CAT_LABELS = [['sait', 'sait'], ['hesite', 'hésite'], ['confond', 'confond'], ['ne_sait_pas', 'ne sait pas']]

/** Bloc « Préamorce de la classe » : comptages par notion, mots-obstacles, freins. */
function blocPreamorce(c) {
  const lignes = c.notions.map((n) => {
    const k = c.comptages?.[n.id] ?? {}
    const nombres = CAT_LABELS.map(([cle, lib]) => `${lib} : ${k[cle] ?? 0}`).join(', ')
    const texteNote = c.notes?.[n.id] || k.note
    const note = texteNote ? ` | note de l'enseignant : ${texteNote}` : ''
    return `- [${n.id}] ${n.libelle} (clé : ${n.cle ? 'oui' : 'non'}) — ${nombres}${note}`
  })
  const mots = (c.mots_obstacles ?? []).join(', ')
  return `\nPréamorce de la classe :\n${lignes.join('\n')}\n\nMots-obstacles : ${mots || 'aucun'}\n\nFreins d'accrochage signalés : ${c.freins || 'aucun'}\n`
}

const bloc = (titre, lignes) => (lignes.length ? `\n${titre} :\n${lignes.join('\n')}\n` : `\n${titre} : aucun renseigné\n`)

/** Description commune de la classe et de la séquence. */
export function messageCua(c) {
  const au = (c.au ?? []).map((l) => `- ${l}`)
  const reponses = (c.reponses ?? []).map((r) => `- ${r.question} → ${r.reponse}`)
  const arbitrages = (c.arbitrages ?? []).map((a) => `- ${a}`)
  return `Titre / thème : ${c.titre}
Objectif final : ${c.objectif}
Critères de réussite communs : ${c.criteres}
Nombre de séances : ${c.nb_seances}
Effectif et organisation : ${c.effectif}
Matériel disponible : ${c.materiel}
Description de la classe par l'enseignant : ${c.description}
Profils signalés par l'enseignant : ${(c.profils ?? []).join(', ') || 'aucun'}
${bloc('Aménagements universels (AU)', au)}${arbitrages.length ? bloc('Arbitrages de l\'enseignant sur des aménagements contradictoires', arbitrages) : ''}${reponses.length ? bloc('Réponses de l\'enseignant à tes questions', reponses) : ''}${c.notions ? blocPreamorce(c) : ''}`
}
