/**
 * Séquence CUA en trois temps : questions → propositions → séquence.
 * Prompts et schémas de sortie utilisés par api/generate.js.
 */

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
  ar: liste({ type: 'integer' }, 'Numéros des AR qui ont réellement influencé cette proposition, sinon liste vide'),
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
}

export const MAX_TOKENS_CUA = { cua_questions: 900, cua_propositions: 4000, creer_sequence: 3000 }

const RESPECT = `Les aménagements universels (AU) valent pour toute la classe. Les aménagements raisonnables (AR) concernent certains élèves : tout ce que tu proposes à la classe doit rester praticable en les respectant. Ne désigne aucun élève et ne suppose aucun diagnostic.`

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
Les 3 options d'un principe visent le même niveau d'exigence et diffèrent réellement par leur démarche.
Chaque option tient compte du niveau, de l'effectif, de l'organisation et du matériel déclarés. N'utilise aucun matériel non déclaré, hors papier et tableau si l'enseignant ne les exclut pas.
N'invente rien sur la classe. Ce qui est répondu « Je ne sais pas » reste inconnu.
${RESPECT}
Dans "ar", indique les numéros des AR qui ont réellement orienté l'option.`
  }
  return null
}

const bloc = (titre, lignes) => (lignes.length ? `\n${titre} :\n${lignes.join('\n')}\n` : `\n${titre} : aucun renseigné\n`)

/** Description commune de la classe et de la séquence. */
export function messageCua(c) {
  const au = (c.au ?? []).map((l) => `- ${l}`)
  const ar = (c.ar ?? []).map((l, i) => `${i + 1}. ${l}`)
  const reponses = (c.reponses ?? []).map((r) => `- ${r.question} → ${r.reponse}`)
  const arbitrages = (c.arbitrages ?? []).map((a) => `- ${a}`)
  return `Titre / thème : ${c.titre}
Objectif final : ${c.objectif}
Nombre de séances : ${c.nb_seances}
Effectif et organisation : ${c.effectif}
Matériel disponible : ${c.materiel}
Description de la classe par l'enseignant : ${c.description}
Profils signalés par l'enseignant : ${(c.profils ?? []).join(', ') || 'aucun'}
${bloc('Aménagements universels (AU)', au)}${bloc('Aménagements raisonnables (AR), numérotés', ar)}${arbitrages.length ? bloc('Arbitrages de l\'enseignant sur des aménagements contradictoires', arbitrages) : ''}${reponses.length ? bloc('Réponses de l\'enseignant à tes questions', reponses) : ''}`
}
