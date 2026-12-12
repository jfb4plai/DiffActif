/**
 * Fiche structurée : règles d'aménagement universel tenues par le code.
 * node scripts/test-support.mjs   (ou npm run test:support)
 * Cours fictif (la plante) : aucun contenu de manuel dans le dépôt.
 */
import assert from 'node:assert/strict'
import { Packer } from 'docx'
import JSZip from 'jszip'
import { SCHEMA_SUPPORT, SCHEMA_VERIFICATION } from '../api/_supportSchema.js'
import { validerSupport, estimerLignes, activitesDeVerification, LIGNES_PAR_PAGE } from '../src/lib/support.js'
import { construireSupportDocx } from '../src/lib/exportSupport.js'

const bloc = (type, extra = {}) => ({ type, texte: '', items: [], colonnes: [], nombre: 0, ...extra })
const fiche = {
  titre: 'Les parties d\'une plante', matiere: 'Sciences',
  activites: [
    { titre: 'Je découvre', consignes: [{ verbe: 'Lis', texte: 'le texte.' }], blocs: [
      bloc('paragraphe', { texte: 'La **racine** boit l\'eau. La **tige** porte les feuilles.' }),
      bloc('puces', { items: ['La feuille capte la **lumière**.', 'La fleur donne le fruit.'] }),
    ] },
    { titre: 'Je complète', consignes: [{ verbe: 'Écris', texte: 'le nom sur chaque ligne.' }], blocs: [
      bloc('banque', { items: ['racine', 'tige', 'feuille'] }),
      bloc('lignes', { texte: 'Elle boit l\'eau :', nombre: 2 }),
    ] },
    { titre: 'Je choisis', consignes: [{ verbe: 'Coche', texte: 'ta façon de répondre.' }], blocs: [
      bloc('cases', { items: ['Je dessine', 'J\'explique à voix haute'] }),
    ] },
  ],
}
const verification = { parties: [{
  niveau: 'memoriser', titre: 'Je retiens', consigne: { verbe: 'Coche', texte: 'la bonne réponse.' },
  questions: [
    { type: 'choix', enonce: 'Qui boit l\'eau ?', options: ['la racine', 'la fleur'], lignes: [], colonnes: [] },
    { type: 'tableau', enonce: 'Complète le tableau.', options: [], lignes: ['racine', 'feuille'], colonnes: ['sous la terre'] },
    { type: 'courte', enonce: 'La tige porte ...', options: [], lignes: [], colonnes: [] },
  ],
  reponses: ['CORRIGE-SECRET la racine'], remediation: 'PISTE-SECRETE observer une plante arrachée.',
}] }

// ── Schéma fermé, tous champs requis ─────────────────────────────────
;(function ferme(s, chemin) {
  if (s.type === 'object') {
    assert.equal(s.additionalProperties, false, chemin)
    assert.deepEqual([...s.required].sort(), Object.keys(s.properties).sort(), chemin)
    for (const [k, v] of Object.entries(s.properties)) ferme(v, `${chemin}.${k}`)
  }
  if (s.type === 'array') ferme(s.items, `${chemin}[]`)
})({ type: 'object', additionalProperties: false, required: ['a', 'b'], properties: { a: SCHEMA_SUPPORT, b: SCHEMA_VERIFICATION } }, 'schema')
console.log('schema : OK')

// ── Validation ───────────────────────────────────────────────────────
assert.deepEqual(validerSupport(fiche), [])
const avec = (a) => validerSupport({ ...fiche, activites: [a] }).join(' | ')
assert.match(avec({ ...fiche.activites[0], consignes: [{ verbe: '', texte: 'le texte.' }] }), /verbe/)
assert.match(avec({ ...fiche.activites[0], consignes: [] }), /consigne/)
const trop = { ...fiche.activites[0], blocs: [bloc('lignes', { nombre: LIGNES_PAR_PAGE })] }
assert.ok(estimerLignes(trop) > LIGNES_PAR_PAGE)
assert.match(avec(trop), /une page/)
assert.match(avec({ ...fiche.activites[0], blocs: [bloc('frise')] }), /inconnu/)
// Calibrage mesuré dans Word le 2026-12-12 : 21 cases ou 25 lignes d'écriture débordent d'une page.
const seule = (b) => ({ titre: 'Limite', consignes: [{ verbe: 'Coche', texte: 'ta réponse.' }], blocs: [b] })
const cases = (n) => seule(bloc('cases', { items: Array(n).fill('la racine') }))
const ecrire = (n) => seule(bloc('lignes', { nombre: n }))
assert.match(avec(cases(21)), /une page/)
assert.match(avec(ecrire(25)), /une page/)
assert.equal(avec(cases(18)), '')
assert.equal(avec(ecrire(22)), '')
assert.match(validerSupport({ ...fiche, activites: [] }).join(), /aucune activité/i)
assert.equal(activitesDeVerification(verification).length, 1)
console.log('validation : OK')

// ── Document produit ─────────────────────────────────────────────────
async function lire(options) {
  const zip = await JSZip.loadAsync(await Packer.toBuffer(construireSupportDocx(fiche, options)))
  const noms = Object.keys(zip.files).filter((n) => /word\/(document|header\d*|footer\d*)\.xml$/.test(n))
  const parties = Object.fromEntries(await Promise.all(noms.map(async (n) => [n, await zip.file(n).async('string')])))
  return { parties, document: parties['word/document.xml'], tout: Object.values(parties).join('') }
}
const paragraphes = (xml) => xml.match(/<w:p(?: [^>]*)?>[\s\S]*?<\/w:p>/g) ?? []
const avecTexte = (p) => /<w:t[ >]|<w:instrText/.test(p)

const eleve = await lire({ verification, corrige: false })
for (const [n, xml] of Object.entries(eleve.parties)) {
  const petites = [...xml.matchAll(/<w:sz w:val="(\d+)"/g)].map((m) => Number(m[1])).filter((t) => t < 28)
  assert.deepEqual(petites, [], `taille sous 14 pt dans ${n}`)
  assert.ok(!/<w:i\/>|<w:iCs\/>/.test(xml), `italique dans ${n}`)
  assert.ok(!/<w:jc w:val="(center|right|both)"/.test(xml), `alignement dans ${n}`)
  for (const p of paragraphes(xml).filter(avecTexte)) assert.match(p, /w:line="360"/, `interligne dans ${n} : ${p.slice(0, 200)}`)
}
assert.match(eleve.document, /<w:pgSz w:w="11906" w:h="16838"/)
assert.match(eleve.tout, /PAGE/)
assert.match(eleve.tout, /NUMPAGES/)
assert.match(eleve.tout, /Sciences — Les parties d(&apos;|')une plante/)
assert.ok(!/SECRET/.test(eleve.tout), 'le corrigé ne doit pas figurer dans la version élève')
console.log('regles : OK')

// Chaque activité forme un bloc : seul son dernier paragraphe peut quitter la page suivant.
// Toutes les lignes comptent, y compris les lignes d'écriture sans texte.
const corps = paragraphes(eleve.document)
const libres = corps.filter((p) => !/<w:keepNext\/>/.test(p))
assert.equal(libres.length, 4, `une coupure possible par activité, trouvé ${libres.length}`)
// Une activité qui finit par un tableau : toutes les rangées sauf la dernière retiennent la suivante.
const rangees = eleve.document.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g)
assert.ok(rangees.length >= 3)
for (const r of rangees.slice(0, -1)) for (const p of paragraphes(r)) assert.match(p, /<w:keepNext\/>/)
for (const r of rangees) assert.match(r, /<w:cantSplit\/>/)
console.log('meme-page : OK')

const prof = await lire({ verification, corrige: true })
assert.match(prof.document, /CORRIGE-SECRET/)
assert.match(prof.document, /PISTE-SECRETE/)
console.log('corrige : OK')

assert.equal((await lire({ verification, corrige: false })).document, eleve.document)
console.log('deterministe : OK')
