/**
 * Singularité de la classe : extraction des notions, préamorce, juge.
 * Schémas de sortie et prompts système utilisés par api/generate.js.
 * Les helpers de schéma sont dupliqués ici pour éviter un import circulaire avec _cua.js.
 */
import { CATEGORIES } from '../src/lib/singularite.js'

const objet = (properties) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
})
const texte = (description) => ({ type: 'string', description })
const liste = (items, description) => ({ type: 'array', items, description })

export const MODES_REPONSE = ['oral', 'ardoise', 'dessin', 'designation']

/** Ancrage d'une proposition dans le comptage de la classe (utilisé par _cua.js). */
export const ANCRAGE = objet({
  notion_id: texte('Identifiant de la notion citée'),
  categorie: { type: 'string', enum: CATEGORIES, description: 'Catégorie de réponse dont le comptage est supérieur à zéro' },
  effet: texte('Ce que ce comptage change dans la proposition, 1 phrase'),
})

export const SCHEMAS_SINGULARITE = {
  cua_extraire: objet({
    notions: liste(objet({
      id: texte('Identifiant court et stable : n1, n2, n3...'),
      libelle: texte('La notion en quelques mots, vocabulaire du cours'),
      cle: { type: 'boolean', description: 'Vrai si l\'objectif ne peut pas être atteint sans cette notion' },
      prerequis_implicite: texte('Ce que le cours suppose acquis sans le dire, vide si rien'),
    }), '4 à 8 notions'),
    mots_obstacles: liste(texte('Un mot ou une expression du cours'), 'Mots probablement inconnus ou ambigus pour le niveau déclaré'),
    ecart_niveau: objet({
      signale: { type: 'boolean', description: 'Vrai si le vocabulaire du cours dépasse nettement le niveau déclaré' },
      detail: texte('Ce qui dépasse le niveau, 1 phrase, vide si rien'),
    }),
  }),
  cua_preamorce: objet({
    items: liste(objet({
      notion_id: texte('Identifiant de la notion visée'),
      consigne_orale: texte('Ce que l\'enseignant dit à la classe, 1 à 2 phrases courtes'),
      mode_reponse: { type: 'string', enum: MODES_REPONSE, description: 'Comment chaque élève répond' },
      attendu: texte('Réponse attendue, 1 phrase'),
      erreurs_typiques: liste(texte('Une erreur ou confusion fréquente'), '1 à 3 erreurs'),
      version_visuelle: texte('Support sans texte : dessin, objet ou geste, pour les élèves qui ne maîtrisent pas la langue du cours'),
    }), 'Un item par notion clé, au plus un par autre notion'),
    item_lien_metier: texte('Un item de plus qui relie la matière au métier ou à la vie de la classe ; chaîne vide si aucun frein d\'accrochage n\'est signalé'),
  }),
  cua_juger: objet({
    verdicts: liste(objet({
      id: texte('Identifiant de la proposition jugée, recopié tel quel'),
      verdict: { type: 'string', enum: ['depend', 'interchangeable'], description: 'depend : tient au comptage de la classe ; interchangeable : conviendrait telle quelle au lot miroir' },
      justification: texte('Une phrase'),
    }), 'Un verdict par proposition du lot réel'),
  }),
  cua_verifier: objet({
    erreurs: liste(objet({
      id: texte('Identifiant de la proposition, recopié tel quel'),
      phrase: texte('Le passage en cause, cité tel quel'),
      correction: texte('Ce qui est exact, en une phrase'),
      gravite: { type: 'string', enum: ['fausse', 'a_nuancer'], description: 'fausse : un élève apprendrait quelque chose de faux ou ne pourrait pas faire la tâche' },
    }), 'Toutes les affirmations fausses ou trompeuses ; liste vide si aucune'),
  }),
  cua_relire: objet({
    verdicts: liste(objet({
      id: texte('Identifiant de la proposition relue, recopié tel quel'),
      verdict: { type: 'string', enum: ['clair', 'a_signaler', 'a_regenerer'], description: 'a_regenerer : faux ou inapplicable ; a_signaler : imprécision que l\'enseignant règle lui-même' },
      motif: texte('Si pas clair, le défaut précis en une phrase ; sinon chaîne vide'),
    }), 'Un verdict par proposition'),
  }),
}

const REGLES = `Même activité, même objectif et mêmes critères de réussite pour toute la classe. Ne nomme aucun élève et ne suppose aucun diagnostic.`

export function systemExtraire(base) {
  return `${base}

Tu lis un cours et tu en extrais les notions sur lesquelles repose l'objectif.
- Entre 4 et 8 notions, formulées avec les mots du cours.
- N'invente aucune notion absente du cours.
- cle = vrai pour une notion sans laquelle l'objectif ne peut pas être atteint, faux pour les autres.
- prerequis_implicite : ce que le cours suppose acquis sans le dire. Chaîne vide si rien.
- mots_obstacles : mots ou expressions du cours probablement inconnus ou ambigus pour le niveau déclaré.
- ecart_niveau.signale = vrai si le vocabulaire du cours dépasse nettement le niveau, le type d'enseignement et la matière déclarés ; detail dit quoi.
- id : n1, n2, n3... dans l'ordre du cours.`
}

export function systemPreamorce(base) {
  return `${base}

Tu prépares une préamorce : un court temps de classe, 5 minutes au total, qui permet à l'enseignant de compter, notion par notion, combien d'élèves savent, hésitent, confondent ou ne savent pas.
- Un item par notion clé, au plus un item par autre notion.
- Chaque élève répond à l'oral, sur ardoise, par un dessin ou en désignant : jamais en lisant ni en écrivant un texte.
- consigne_orale : phrases courtes, vocabulaire du niveau, sans mot-obstacle non expliqué.
- erreurs_typiques : les réponses fausses que l'enseignant doit savoir ranger dans « confond » ou « hésite ».
- version_visuelle : un support sans texte (dessin, objet, geste) utilisable par un élève qui ne maîtrise pas la langue du cours.
- item_lien_metier : seulement si des freins d'accrochage sont signalés, un item qui relie la matière au métier ou à la vie de la classe, en tenant compte de ces freins. Sinon, chaîne vide.
- Au moins un item invite à relier la notion à ce que les élèves connaissent ou vivent déjà (leur représentation, une image, un exemple de leur quotidien ou de leur atelier), pas seulement à vérifier un savoir : ces réponses se rangent dans « confond », « hésite » ou « sait » et montrent d'où les élèves partent.
- La préamorce ne demande aucun nom d'élève et aucune information médicale.
${REGLES}`
}

export function systemJuger(base) {
  return `${base}

Tu juges si des propositions pédagogiques sont réellement ancrées dans une classe.
Tu reçois deux lots de propositions, regroupées par principe : le lot réel, construit à partir des comptages de la classe, et le lot miroir, construit à partir de comptages d'une autre classe.
Pour chaque proposition du lot réel, dis si elle dépend des comptages de la classe ou si elle conviendrait à une autre classe, telle quelle, comme l'une des propositions du lot miroir.
- depend : retirer les comptages la rendrait différente ou inapplicable.
- interchangeable : elle conviendrait à une autre classe sans changement.
- Une phrase de justification, factuelle.
- Chaque proposition porte un id : renvoie un verdict par id, recopié tel quel, sans en omettre ni en ajouter.
${REGLES}`
}

export function systemRelire(base) {
  return `${base}

Tu relis des propositions pédagogiques une par une. Trois verdicts.
a_regenerer, seulement pour un défaut grave et avéré :
- erreur disciplinaire ou fait douteux affirmé comme vrai, y compris dans le sens donné à l'apprentissage ;
- exemple qui contredit le critère demandé : vérifie un par un chaque exemple, image ou spécimen cité contre ce critère, exceptions de la discipline comprises ;
- activité impossible ou contradictoire : tri en catégories exclusives contenant des éléments communs aux deux, question à laquelle deux réponses sont vraies sur les supports décrits, supports qui ne permettent pas d'observer ce qu'on demande, équipement non déclaré (des images, cartes ou fiches à dessiner ou imprimer sur papier sont admises), objectif ou critères contredits ;
- ancrage qui invente une information sur la classe ou repose sur une supposition ;
- morale plaquée ou stéréotype.
a_signaler : une imprécision réelle que l'enseignant peut régler lui-même en préparant (image exacte, liste des exemples, répartition des rôles, format de réponse).
clair : un collègue pourrait mener l'activité telle quelle. Motif vide.
Le motif dit le défaut précis en une phrase.
Chaque proposition porte un id : renvoie un verdict par id, recopié tel quel, sans en omettre ni en ajouter.
${REGLES}`
}

export function systemVerifier(base) {
  return `${base}

Tu es spécialiste de la discipline du cours. Tu vérifies uniquement l'exactitude des faits : rien sur la pédagogie, le style ou l'organisation.
Relis chaque phrase de chaque champ (titre, description, matériel, ancrage, sens, paliers, accès, contenu d'étape, consignes, textes et questions de la fiche, réponses attendues, pistes), une par une, y compris les phrases de motivation et les apartés.
Vérifie aussi chaque exemple, spécimen ou instrument cité : appartient-il à la catégorie annoncée, permet-il d'observer ce qu'on demande, les catégories proposées s'excluent-elles vraiment ?
Liste TOUTES les erreurs, pas seulement la plus visible : une proposition peut en avoir plusieurs, une entrée par erreur.
- fausse : affirmation inexacte, ou observation impossible avec le moyen annoncé.
- a_nuancer : simplification trompeuse qui mérite une précision. Ne signale pas une simplification normale au niveau des élèves.
En cas de doute sur un fait, signale-le en a_nuancer et dis qu'il est à vérifier. Liste vide si rien.`
}
