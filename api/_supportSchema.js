/**
 * Schémas du support élève et de la vérification des acquis.
 * L'IA ne fournit que du contenu : ni taille, ni police, ni saut de page. La mise en page
 * est calculée par src/lib/exportSupport.js.
 */

const texte = (description) => ({ type: 'string', description })
const liste = (items, description) => ({ type: 'array', items, description })
const objet = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties })

export const TYPES_BLOC = ['paragraphe', 'puces', 'banque', 'lignes', 'cases', 'tableau']
export const TYPES_QUESTION = ['choix', 'courte', 'tableau']

const CONSIGNE = objet({
  verbe: texte('Verbe d\'action à l\'impératif, un seul'),
  texte: texte('Suite de la consigne : une seule action, phrase courte'),
})

const BLOC = objet({
  type: { type: 'string', enum: TYPES_BLOC, description: 'paragraphe, puces (idées à lire), banque (mots à utiliser), lignes (pour écrire), cases (à cocher), tableau' },
  texte: texte('paragraphe : le texte ; lignes : l\'amorce, ou "" ; sinon "". Mots-clés entre ** **'),
  items: liste(texte('Un élément'), 'puces, banque, cases : les éléments ; tableau : les intitulés de lignes ; sinon []'),
  colonnes: liste(texte('Un intitulé'), 'tableau : les intitulés de colonnes ; sinon []'),
  nombre: { type: 'integer', description: 'lignes : nombre de lignes pour écrire ; sinon 0' },
})

export const SCHEMA_SUPPORT = objet({
  titre: texte('Chapitre traité'),
  matiere: texte('Matière'),
  activites: liste(objet({
    titre: texte('Titre court de l\'activité'),
    consignes: liste(CONSIGNE, 'Une consigne par action'),
    blocs: liste(BLOC, 'Contenu et zone de travail, qui tiennent sur une page avec les consignes'),
  }), 'Activités dans l\'ordre'),
})

export const SCHEMA_VERIFICATION = objet({
  parties: liste(objet({
    niveau: { type: 'string', enum: ['memoriser', 'comprendre', 'appliquer', 'analyser', 'evaluer'], description: 'Niveau de Bloom de la partie' },
    titre: texte('Titre dit à l\'élève, ex : "Je retiens"'),
    consigne: CONSIGNE,
    questions: liste(objet({
      type: { type: 'string', enum: TYPES_QUESTION, description: 'choix (cases), courte (une ligne à écrire), tableau' },
      enonce: texte('Question ou amorce, phrase courte'),
      options: liste(texte('Une réponse possible'), 'choix : 2 à 4 réponses ; sinon []'),
      lignes: liste(texte('Un intitulé'), 'tableau : intitulés de lignes ; sinon []'),
      colonnes: liste(texte('Un intitulé'), 'tableau : intitulés de colonnes ; sinon []'),
    }), 'Questions de la partie'),
    reponses: liste(texte('Réponse attendue'), 'Une par question, pour l\'enseignant'),
    remediation: texte('Piste si l\'élève se trompe, pour l\'enseignant'),
  }), 'Du niveau le plus simple au niveau visé'),
})

export const SCHEMA_RELECTURE_SUPPORT = objet({
  erreurs: liste(objet({
    id: texte('Identifiant de la proposition, recopié tel quel'),
    phrase: texte('Le passage en cause, cité tel quel'),
    correction: texte('Ce qui est exact, en une phrase'),
    gravite: { type: 'string', enum: ['fausse', 'a_nuancer'] },
    retenue: { type: 'boolean', description: "Décidé en dernier : false si, après examen, la phrase est exacte au niveau des élèves et il n'y a rien à changer" },
  }), 'Uniquement ce que l\'enseignant doit corriger ou vérifier ; liste vide si rien'),
})
