/**
 * Lecture d'une fiche AménagActif entièrement dans le navigateur.
 * Ne PAS remplacer par extractFile() : celui-ci envoie l'image des pages à l'IA,
 * or ces fiches contiennent des noms d'élèves.
 */

import * as pdfjsLib from 'pdfjs-dist'
import PDFWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { analyserFiche } from './ficheAmenag'

pdfjsLib.GlobalWorkerOptions.workerSrc = PDFWorker

export async function lireFiche(file) {
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('Déposez le PDF de la fiche AménagActif.')
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
  const items = []
  let largeur = 595
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    largeur = page.view[2]
    const { items: textes } = await page.getTextContent()
    for (const t of textes) {
      items.push({ page: p, x: t.transform[4], y: t.transform[5], w: t.width, h: t.height, str: t.str })
    }
  }
  return analyserFiche(items, largeur)
}
