/** Page Supports : ce qui manque, nettoyage des champs modifiés, images, anomalies. */
import assert from 'node:assert/strict'
import { Packer } from 'docx'
import { niveauVise, saisiesDepuisSequence, manques, nettoyerFiche, nettoyerVerification, ficheExportable, anomalies } from '../src/lib/supportEdition.js'
import { construireSupportDocx } from '../src/lib/exportSupport.js'

assert.equal(niveauVise('Distinguer une cellule', [{ bloom: 'evaluer' }]), 'analyser')
assert.equal(niveauVise('La cellule', [{ bloom: 'comprendre' }, { bloom: 'appliquer' }]), 'appliquer')
assert.equal(niveauVise('La cellule', []), '')

// Séquence enregistrée avant cette version : on sait dire ce qui manque.
const ancienne = saisiesDepuisSequence({ objectif: 'La cellule', matiere: 'Sciences', contexte: null })
assert.deepEqual(manques(ancienne), ['le texte du chapitre', 'les critères de réussite', 'le niveau de Bloom visé'])
const complete = saisiesDepuisSequence({ objectif: 'Nommer les parties', contexte: { chapitre: 'Texte', criteres: 'Je nomme', choix: [], au: ['A'] } })
assert.deepEqual(manques(complete), [])
assert.equal(complete.bloom, 'memoriser')
console.log('saisies : OK')

const bloc = (type, e = {}) => ({ type, texte: '', items: [], colonnes: [], nombre: 0, ...e })
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const fiche = { titre: 'T', matiere: 'M', activites: [{
  titre: 'A', consignes: [{ verbe: ' Lis ', texte: 'le texte. ' }, { verbe: '', texte: '' }],
  blocs: [bloc('puces', { items: ['une idée', '', '  '] }), bloc('paragraphe'), bloc('cases', { items: [''] }), bloc('lignes', { nombre: 2 })],
  image: { data: png, type: 'png', largeur: 100, hauteur: 100 },
}] }
const propre = nettoyerFiche(fiche)
assert.deepEqual(propre.activites[0].consignes, [{ verbe: 'Lis', texte: 'le texte.' }])
assert.deepEqual(propre.activites[0].blocs.map((b) => b.type), ['puces', 'lignes'])
assert.deepEqual(propre.activites[0].blocs[0].items, ['une idée'])
assert.equal(fiche.activites[0].blocs.length, 4, "la fiche affichée n'est pas modifiée")

const verification = { parties: [
  { niveau: 'memoriser', titre: 'R', consigne: { verbe: 'Coche', texte: 'la réponse.' }, reponses: ['a', ''], remediation: 'r',
    questions: [{ type: 'choix', enonce: 'Q', options: ['a', 'b', ''], lignes: [], colonnes: [] }] },
  { niveau: 'comprendre', titre: 'Vide', consigne: { verbe: 'Lis', texte: 'x' }, reponses: [], remediation: '', questions: [] },
] }
assert.equal(nettoyerVerification(verification).parties.length, 1)
assert.deepEqual(nettoyerVerification(verification).parties[0].questions[0].options, ['a', 'b'])
assert.equal(nettoyerVerification(null), null)
console.log('nettoyage : OK')

assert.deepEqual(anomalies(fiche, verification), [])
const haute = { ...fiche, activites: [{ ...fiche.activites[0], blocs: [bloc('lignes', { nombre: 30 })] }] }
assert.match(anomalies(haute, verification).join(), /une page/)
console.log('anomalies : OK')

const exportable = ficheExportable(fiche)
assert.ok(exportable.activites[0].image.data instanceof Uint8Array)
assert.equal(exportable.activites[0].image.data[1], 80) // « P » de PNG
assert.ok((await Packer.toBuffer(construireSupportDocx(exportable, { verification: nettoyerVerification(verification), corrige: true }))).length > 1000)
console.log('image : OK')
