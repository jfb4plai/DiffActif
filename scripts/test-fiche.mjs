/**
 * Tests de la lecture des fiches AménagActif (données fictives).
 *   node scripts/test-fiche.mjs                 → tests
 *   node scripts/test-fiche.mjs chemin/fiche.pdf → affiche ce qui serait lu
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { analyserFiche, contradictions, nomsDans } from '../src/lib/ficheAmenag.js'

if (process.argv[2]) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const pdf = await getDocument({ data: new Uint8Array(fs.readFileSync(process.argv[2])) }).promise
  const items = []
  for (let p = 1; p <= pdf.numPages; p++) {
    for (const t of (await (await pdf.getPage(p)).getTextContent()).items) {
      items.push({ page: p, x: t.transform[4], y: t.transform[5], w: t.width, h: t.height, str: t.str })
    }
  }
  console.log(analyserFiche(items))
  process.exit(0)
}

const i = (y, x, w, str, h = 10, page = 1) => ({ page, x, y, w, h, str })

const classe = analyserFiche([
  i(739, 135, 297, 'Aménagements Universels et Raisonnables — 5X', 13),
  i(677, 40, 33, 'Élèves'), i(677, 76, 3, ':'), i(677, 82, 78, 'Zoé Fictive'),
  i(646, 88, 161, 'Référent(s) PLAI de votre classe'),
  i(580, 40, 160, 'Contexte de la classe :', 16),
  i(539, 46, 61, 'classe daspa'), i(523, 46, 90, 'Modifié le 29/09/2026', 9),
  i(483, 40, 245, 'AU applicable(s) à toute la classe :', 16),
  i(446, 58, 495, 'Mise en page : police sans empattement (Arial, Verdana), sans italique ; taille de police 12', 12),
  i(426, 58, 120, 'minimum ; interligne 1,5', 12),
  i(407, 58, 240, 'Mettre à disposition des casques anti-bruit', 12),
  i(175, 40, 191, 'AR spécifiques à un élève :', 16),
  i(135, 46, 355, '1. SUPPORTS ET DOCUMENTS ÉCRITS, MISE EN PAGE'),
  i(107, 46, 151, 'Utiliser des cartes mentales'), i(107, 390, 40, 'Zoé F.'),
  i(79, 46, 300, 'Utiliser des outils adaptés en géométrie (équerre,'),
  i(64, 46, 100, 'compas à roulette)'),
  i(37, 46, 148, 'Ne pas utiliser de carte mentale'),
  i(17, 429, 127, 'Édité le 03/12/2026 · Page 1 / 1', 9),
  i(780, 40, 116, 'Commentaires :', 16, 2),
  i(740, 46, 25, 'Zoé F.', 10, 2), i(740, 142, 185, 'donnée privée', 10, 2),
])

assert.equal(classe.type, 'classe')
assert.equal(classe.contexte, 'classe daspa')
assert.equal(classe.au.length, 2)
assert.match(classe.au[0], /taille de police 12 minimum/)
assert.deepEqual(classe.ar, [
  'Utiliser des cartes mentales',
  'Utiliser des outils adaptés en géométrie (équerre, compas à roulette)',
  'Ne pas utiliser de carte mentale',
])
assert.ok(classe.noms.includes('Zoé'))
const sortie = JSON.stringify({ au: classe.au, ar: classe.ar, contexte: classe.contexte })
assert.doesNotMatch(sortie, /Zoé|Fictive|donnée privée/)
assert.equal(contradictions(classe.ar).length, 1)
assert.deepEqual(nomsDans('Aider Zoé à ranger', classe.noms), ['Zoé'])

const eleve = analyserFiche([
  i(750, 60, 400, 'Aménagements Universels et Raisonnables — Zoé Fictive PAR (5X)', 13),
  i(700, 40, 245, 'AU applicable(s) à toute la classe :', 16),
  i(680, 58, 240, 'Mettre à disposition des casques anti-bruit', 12),
  i(650, 40, 220, 'Aménagements de Zoé Fictive :', 16),
  i(625, 40, 150, '2. COMMUNICATION ORALE', 12),
  i(605, 58, 100, 'Parler face à l’élève', 12),
  i(585, 58, 110, 'Parler sans se déplacer', 12),
  i(550, 40, 90, 'Commentaire', 12),
  i(530, 40, 100, 'donnée privée'),
])
assert.equal(eleve.type, 'eleve')
assert.deepEqual(eleve.ar, ['Parler face à l’élève', 'Parler sans se déplacer'])
assert.equal(eleve.au.length, 1)
assert.doesNotMatch(JSON.stringify({ au: eleve.au, ar: eleve.ar }), /Zoé|Fictive|PAR|privée/)

assert.throws(() => analyserFiche([i(700, 40, 100, 'Autre document')]), /non|n'est pas/)

console.log('Lecture des fiches : tous les tests passent.')
