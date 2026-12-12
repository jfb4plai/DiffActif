/**
 * Mise en page déterministe d'une fiche : A4, Arial 14, interligne 1,5, alignement à gauche,
 * aucune italique, chaque activité (consigne, image, zone de travail) sur la même page.
 */
import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, Header, Footer,
  PageNumber, WidthType, BorderStyle, TableLayoutType, TabStopType,
} from 'docx'
import fileSaver from 'file-saver'
import { LIBELLES_BLOOM } from './cua30.js'
import { activitesDeVerification, tailleImage } from './support.js'

const TAILLE = 28                      // 14 points
const INTERLIGNE = { line: 360, lineRule: 'auto' }
const LARGEUR = 10206                  // A4 (11906) moins deux marges de 850
const MARGE = 850
const TRAIT = { style: BorderStyle.DOTTED, size: 8, color: '000000', space: 1 }
const CADRE = { style: BorderStyle.SINGLE, size: 8, color: '000000' }

/** Texte avec mots-clés entre ** ** ; les cases à cocher sont agrandies pour la main. */
function runs(texte, options = {}) {
  return String(texte ?? '').split('**').flatMap((morceau, i) =>
    morceau.split(/(☐)/).filter(Boolean).map((t) =>
      new TextRun({ text: t, bold: i % 2 === 1 || options.bold, ...(t === '☐' ? { size: 36 } : {}) })))
}

const para = (texte, { bold, ...options } = {}) =>
  new Paragraph({ children: runs(texte, { bold }), keepNext: true, keepLines: true, ...options, spacing: { ...INTERLIGNE, ...options.spacing } })

// Sans « between », Word ne dessine qu'un trait pour plusieurs lignes identiques qui se suivent.
const ligneEcriture = (dernier) => new Paragraph({
  children: [], spacing: { line: 520, lineRule: 'exact' }, border: { bottom: TRAIT, between: TRAIT }, keepNext: !dernier, keepLines: true,
})

function tableau({ items, colonnes }, dernier) {
  const n = colonnes.length + 1
  const premiere = colonnes.length ? Math.floor(LARGEUR * 0.4) : LARGEUR
  const autre = colonnes.length ? Math.floor((LARGEUR - premiere) / colonnes.length) : 0
  const largeurs = [premiere, ...Array(n - 1).fill(autre)]
  const rangees = [['', ...colonnes], ...items.map((t) => [t, ...Array(n - 1).fill('')])]
  return new Table({
    width: { size: LARGEUR, type: WidthType.DXA }, columnWidths: largeurs, layout: TableLayoutType.FIXED,
    borders: { top: CADRE, bottom: CADRE, left: CADRE, right: CADRE, insideHorizontal: CADRE, insideVertical: CADRE },
    rows: rangees.map((cellules, i) => new TableRow({
      cantSplit: true,
      children: cellules.map((t, j) => new TableCell({
        width: { size: largeurs[j], type: WidthType.DXA }, margins: { left: 100, right: 100 },
        children: [para(t, { bold: i === 0, keepNext: !(dernier && i === rangees.length - 1) })],
      })),
    })),
  })
}

/** Paragraphes d'une activité ; seul le dernier autorise un saut de page après lui. */
function rendreActivite(a) {
  const morceaux = []                  // fonctions (dernier) => [éléments]
  if (a.entete) morceaux.push((d) => [para(a.entete, { bold: true, keepNext: !d })])
  morceaux.push((d) => [para(a.titre, { bold: true, spacing: { before: a.entete ? 0 : 240 }, keepNext: !d })])
  for (const c of a.consignes) morceaux.push((d) => [para(`**${c.verbe}** ${c.texte}`, { bullet: { level: 0 }, keepNext: !d })])
  if (a.image) {
    morceaux.push((d) => [new Paragraph({
      children: [new ImageRun({ type: a.image.type, data: a.image.data, transformation: tailleImage(a.image) })],
      spacing: INTERLIGNE, keepNext: !d, keepLines: true,
    })])
  }
  for (const b of a.blocs) {
    if (b.type === 'paragraphe') morceaux.push((d) => [para(b.texte, { keepNext: !d })])
    else if (b.type === 'banque') morceaux.push((d) => [para(`**Mots à utiliser :** ${b.items.join(' · ')}`, { keepNext: !d })])
    else if (b.type === 'puces') for (const t of b.items) morceaux.push((d) => [para(t, { bullet: { level: 0 }, keepNext: !d })])
    else if (b.type === 'cases') for (const t of b.items) morceaux.push((d) => [para(`☐ ${t}`, { indent: { left: 397 }, keepNext: !d })])
    else if (b.type === 'tableau') morceaux.push((d) => [tableau(b, d)])
    else if (b.type === 'lignes') {
      if (b.texte) morceaux.push((d) => [para(b.texte, { keepNext: !d })])
      for (let i = 0; i < Math.max(1, b.nombre); i++) morceaux.push((d) => [ligneEcriture(d)])
    }
  }
  const elements = morceaux.flatMap((f, i) => f(i === morceaux.length - 1))
  return a.nouvellePage ? [new Paragraph({ children: [], pageBreakBefore: true, spacing: { line: 20, lineRule: 'exact' }, keepNext: true }), ...elements] : elements
}

/** Réponses et pistes : ajoutées à la seule version enseignant, sur leur propre page. */
function rendreCorrige(verification) {
  const libre = (t, o) => para(t, { keepNext: false, ...o })
  return [
    para('Corrigé et pistes (enseignant) : la décision vous revient', { bold: true, pageBreakBefore: true }),
    ...(verification?.parties ?? []).flatMap((p) => [
      para(`${p.titre} · ${LIBELLES_BLOOM[p.niveau] ?? p.niveau}`, { bold: true, spacing: { before: 240 } }),
      ...p.reponses.map((r) => para(r, { bullet: { level: 0 } })),
      libre(`Si l'élève se trompe : ${p.remediation}`),
    ]),
  ]
}

export function construireSupportDocx(fiche, { verification = null, corrige = false } = {}) {
  const activites = [...fiche.activites, ...activitesDeVerification(verification)]
  const entete = new Header({ children: [
    new Paragraph({ children: runs('Nom : ............................   Classe : ........   Date : ........'), spacing: INTERLIGNE }),
    new Paragraph({
      children: runs(`**${fiche.matiere} — ${fiche.titre}**`), spacing: INTERLIGNE,
      tabStops: [{ type: TabStopType.RIGHT, position: LARGEUR }],
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 1 } },
    }),
  ] })
  const pied = new Footer({ children: [new Paragraph({
    spacing: INTERLIGNE,
    children: [new TextRun('page '), new TextRun({ children: [PageNumber.CURRENT] }), new TextRun(' / '), new TextRun({ children: [PageNumber.TOTAL_PAGES] })],
  })] })
  return new Document({
    styles: { default: { document: { run: { font: 'Arial', size: TAILLE }, paragraph: { spacing: { ...INTERLIGNE, after: 0 } } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: MARGE, bottom: MARGE, left: MARGE, right: MARGE, header: 340, footer: 340 } } },
      headers: { default: entete },
      footers: { default: pied },
      children: [...activites.flatMap(rendreActivite), ...(corrige ? rendreCorrige(verification) : [])],
    }],
  })
}

export async function exportSupportDocx(fiche, options = {}) {
  const blob = await Packer.toBlob(construireSupportDocx(fiche, options))
  fileSaver.saveAs(blob, `DiffActif_Fiche_${options.corrige ? 'enseignant' : 'eleve'}_${new Date().toISOString().slice(0, 10)}.docx`)
}
