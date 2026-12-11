/**
 * Fixture du test réel de divergence. CLASSES FICTIVES : aucune ne correspond
 * à une vraie classe ni à de vrais élèves. Aucun nom d'élève.
 * Cours : UQ18 « L'homme et les micro-organismes », activité 2.
 */

export const NOTIONS = [
  { id: 'n1', libelle: 'Cellule', cle: true },
  { id: 'n2', libelle: 'Noyau délimité par une membrane', cle: true },
  { id: 'n3', libelle: 'ADN', cle: true },
  { id: 'n4', libelle: 'Cytoplasme et organites', cle: true },
  { id: 'n5', libelle: 'Paroi', cle: true },
  { id: 'n6', libelle: 'Être unicellulaire ou pluricellulaire', cle: true },
  { id: 'n7', libelle: 'Taille comparée des cellules', cle: false },
]

const commun = {
  titre: "Cellule eucaryote et cellule procaryote (UQ18 « L'homme et les micro-organismes », activité 2)",
  objectif: 'Distinguer une cellule eucaryote d\'une cellule procaryote à partir de leurs constituants.',
  criteres: 'Nommer les constituants de chaque type de cellule ; dire où se trouve l\'ADN ; classer des exemples.',
  nb_seances: 2,
}

export const CLASSES = {
  // FICTIVE
  '4P mécanique et électricité': {
    ...commun,
    effectif: '18 élèves présents, travail en îlots de 4 à 5, local de sciences partagé',
    materiel: 'Tableau, 2 microscopes, lames préparées, tablettes (6), feuilles A3, marqueurs',
    description: "Classe fictive. Cours commun de sciences en 4e professionnelle. Élèves allophones et élèves à besoins spécifiques. Peu de notions du fondamental acquises, pas de CEB pour plusieurs.",
    freins: 'Peu de lien visible avec les cours professionnels ; consignes écrites longues mal comprises ; décrochage rapide.',
    mots_obstacles: ['eucaryote', 'procaryote', 'organite', 'membrane'],
    // somme <= 18 présents
    comptages: {
      n1: { sait: 4, hesite: 4, confond: 4, ne_sait_pas: 6 },
      n2: { sait: 1, hesite: 3, confond: 6, ne_sait_pas: 8 },
      n3: { sait: 2, hesite: 2, confond: 5, ne_sait_pas: 9 },
      n4: { sait: 0, hesite: 2, confond: 7, ne_sait_pas: 9 },
      n5: { sait: 1, hesite: 2, confond: 6, ne_sait_pas: 9 },
      n6: { sait: 3, hesite: 3, confond: 4, ne_sait_pas: 8 },
      n7: { sait: 2, hesite: 3, confond: 3, ne_sait_pas: 8 },
    },
  },
  // FICTIVE
  '5G sciences': {
    ...commun,
    effectif: '22 élèves présents, travail en binômes ou en grand groupe, laboratoire équipé',
    materiel: 'Tableau interactif, 11 microscopes, lames, loupes binoculaires, ordinateurs portables (11), schémas muets imprimés',
    description: "Classe fictive. 5e générale, option sciences. Acquis solides sur le vivant et la cellule vus en 3e et 4e. Élèves autonomes à l'écrit.",
    freins: 'Aucun frein majeur signalé ; risque d\'ennui si le contenu est répétitif.',
    mots_obstacles: [],
    comptages: {
      n1: { sait: 21, hesite: 1, confond: 0, ne_sait_pas: 0 },
      n2: { sait: 19, hesite: 2, confond: 1, ne_sait_pas: 0 },
      n3: { sait: 18, hesite: 3, confond: 1, ne_sait_pas: 0 },
      n4: { sait: 17, hesite: 4, confond: 1, ne_sait_pas: 0 },
      n5: { sait: 16, hesite: 4, confond: 2, ne_sait_pas: 0 },
      n6: { sait: 20, hesite: 2, confond: 0, ne_sait_pas: 0 },
      n7: { sait: 14, hesite: 5, confond: 2, ne_sait_pas: 1 },
    },
  },
}

