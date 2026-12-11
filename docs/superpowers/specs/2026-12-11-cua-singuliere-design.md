# DiffActif — séquence CUA singulière : préamorce diagnostique, ancrage, contre-épreuve

Date : 2026-12-11. Statut : brouillon soumis à approbation. Aucun code écrit.
Périmètre de ce document : chantier 1. Les chantiers 2 (mise en forme des ressources) et le complément OCR sont listés en fin de document.

## Intention et pourquoi

Le module CUA actuel de DiffActif (Module3_Sequence, api/_cua.js) propose 3 options par principe CUA. Sa seule matière singulière est une description libre de la classe, l'effectif, le matériel et les AU. Rien n'oblige les propositions à en dépendre, et le cours lui-même n'entre pas dans la génération.

Cas fondateur, formation du 2026-12-04 : un prompt générique (texte « Pourquoi dort-on ? », niveau 3e-4e primaire, objectif, trois livrables) a donné quasi les mêmes propositions sur 10 ordinateurs et 3 IA. Jean-François refuse catégoriquement ce résultat. Deux causes identifiées : (1) l'entrée ne contient que des informations qu'une collègue de n'importe quelle école pourrait fournir ; (2) à aucun moment on ne vérifie ce que les élèves savent déjà ni la diversité de leurs profils. Le texte de ce cas dépassait en outre largement le niveau annoncé (hypothalamus, sommeil paradoxal, REM) sans que rien ne le signale.

Principe retenu : la singularité ne peut pas venir de l'IA. Elle entre par ce que seul l'enseignant sait, recueilli par une préamorce obligatoire, puis elle est contrôlée à chaque génération.

## Objectifs

- O1. Aucune séquence n'est proposée sans retour d'une préamorce faite avec la classe.
- O2. Chaque proposition CUA est rattachée à une notion du cours et au comptage de la classe pour cette notion.
- O3. Deux classes réellement différentes, avec le même cours, produisent des propositions qui divergent (critère vérifiable, voir contre-épreuve).
- O4. La préamorce est accessible elle-même (allophones, élèves à besoins spécifiques, élèves sans CEB).
- O5. Le cours téléversé alimente la génération : notions, mots-obstacles, prérequis implicites.

## Non-objectifs

- Aucune décision automatique sur un élève ; aucun nom, aucun code d'élève dans ce flux (retour au niveau de la classe).
- Pas de diagnostic individuel ; la préamorce n'est pas une évaluation.
- Pas de règles pédagogiques déterministes (option C écartée) tant qu'elles ne sont pas sourcées.
- Pas de reprise du texte du support de formation des RochDur.

## Anti-objectifs (échec même si « ça marche »)

- Livrer en silence des propositions quasi identiques d'une classe à l'autre.
- Une préamorce qui mesure la lecture au lieu de la notion.
- Un retour tellement lourd à saisir qu'il est bâclé.
- Un ancrage cosmétique (citer un chiffre sans que la proposition en dépende).

## Contraintes

- Stack existante : React/Vite, Vercel Functions (`api/generate.js`, `api/_cua.js`), Supabase (tables `diff_*`), Haiku 5.5 par défaut, Sonnet 5.5 seulement si justifié.
- Règles PLAI : IA déclaudisée, 80/20 (zone éditable avant tout enregistrement), guidage contextuel sur chaque champ (label, placeholder concret, aide sur l'impact), police min. 16 px, pas de mur de texte.
- AR hors IA (décision du 2026-12-04, inchangée). AU : valent pour toute la classe.
- Références scientifiques : RISS à vérifier avant d'inscrire toute affirmation dans l'app. Le serveur RISS était injoignable le 2026-12-11 : aucune référence validée à ce jour pour ce chantier. Ce qui n'est pas vérifié sera marqué « hors corpus RISS » ou omis.
- Le cours téléversé ne part à l'IA qu'une fois (extraction des notions) ; rien n'est conservé au-delà de la séance, comme pour les fiches AménagActif.
- Tables nouvelles préfixées `diff_`, avec GRANT et RLS (`auth.uid() = user_id`), après vérification des conflits.
- Arbre de travail déjà modifié (api/_cua.js, api/generate.js, scripts/test-cua.mjs, etc., non commités à la date de ce document) : à relire avant d'y toucher.

## État existant exploité

- OCR et lecture de document déjà présents : `src/lib/extractFile.js` (PDF, DOCX, images, rendu canvas puis lecture par modèle de vision) et `api/extract.js`. Le chantier 1 réutilise cette entrée ; l'OCR n'est donc pas à construire pour les PDF scannés.
- Séquence : questions (`cua_questions`) → propositions (`cua_propositions`) → `creer_sequence`, avec import des fiches AménagActif, parcours sans IA, critères communs, export Word.

## Approches considérées

- A. Ancrage obligatoire : chaque proposition cite notion + comptage ; le serveur refuse l'absence d'ancrage. Léger ; l'ancrage peut rester cosmétique.
- **B. Ancrage + contre-épreuve (choisie par Jean-François, 2026-12-11).** A, plus régénération avec un comptage inversé et comparaison : si les deux versions se ressemblent trop, la proposition est rejetée. Reproduit automatiquement le test vécu en formation. Coût : plusieurs appels IA par génération, plus de latence.
- C. Règles déterministes déclenchées par les comptages, IA pour la rédaction seule. Écartée : chaque règle exigerait une source validée RISS.

## Parcours retenu

1. Entrée du cours : PDF, Word, image (OCR existant) ou texte collé.
2. Extraction (un appel IA) : notions clés, mots-obstacles, prérequis implicites, signalement d'un écart manifeste entre le niveau déclaré et le vocabulaire du cours. L'enseignant relit et corrige cette liste.
3. Contexte de classe : niveau, filière, effectif, matériel, profils généraux (allophones, besoins spécifiques, absence de CEB…), freins d'accrochage connus, import optionnel de la fiche classe AménagActif (existant).
4. Génération de la préamorce : 4 à 6 items, un par notion clé, 5 minutes, à l'oral ou sur ardoise, réponse par dessin, désignation, geste ou mot ; aucun item ne demande de lire ou d'écrire un long texte. Items non verbaux ou bilingues possibles quand des allophones sont déclarés. Un item sondant le lien perçu avec le métier/la filière quand l'enseignant signale un frein d'accrochage. Zone éditable : l'enseignant ajuste les items.
5. Retour par comptage : pour chaque notion, nombre d'élèves dans chaque catégorie (sait / hésite / confond / ne sait pas), plus une note libre facultative sur ce qui a été entendu (idée fausse, mot déformé). Saisie en quelques clics ; aucun nom.
6. Verrou : sans retour de préamorce pour au moins les notions marquées « clés », aucune proposition.
7. Propositions CUA (3 par principe) avec champ `ancrage` obligatoire dans le schéma (notion + comptage + effet sur la proposition).
8. Contre-épreuve : voir ci-dessous.
9. L'enseignant relit, modifie, choisit ; la suite du parcours existant (critères communs, séquence, fiche classe, export Word) est conservée.

## Contre-épreuve (spécification)

- Pour chaque lot de propositions, régénérer avec un comptage inversé (jeu de comptages miroir calculé par le code) et comparer.
- Comparaison par un appel de jugement (Haiku) : par proposition, verdict « dépend des données de la classe » ou « interchangeable », avec justification courte.
- Une proposition « interchangeable » est régénérée, 2 tentatives maximum par lot.
- En cas d'échec persistant : l'app l'annonce à l'enseignant et demande une précision sur la classe ; elle ne livre jamais en silence un lot jugé interchangeable.

## Validation automatisée (pour la phase de construction)

Jeu de classes fictives liégeoises, dont une classe de référence : 4P mécanique et électricité, cours commun de sciences, difficultés d'accrochage (peu de lien apparent avec les cours professionnels), allophones et élèves à besoins spécifiques, peu de notions du fondamental acquises (pas de CEB). Cours d'essai : UQ18 « L'homme et les micro-organismes », activité 2 (cellule eucaryote/procaryote). Pour chaque cours : au moins 2 classes contrastées ; le test mesure la divergence des propositions et vérifie la présence de l'ancrage. Les appels IA réels sont à tester avec `vercel dev`, pas `vite dev`.

## Décisions de Jean-François (reprises telles quelles)

- On renforce le module de DiffActif (pas d'app séparée).
- Préamorce = petit test de 5 minutes, à l'oral ou sur ardoises, retour par simple comptage ; indispensable avant la séquence.
- Approche B.
- On commence par le chantier 1.
- Premier cas d'essai : 4P mécanique et électricité (voir plus haut).

## Appels de ma part, à relire

- Quatre catégories de comptage (sait / hésite / confond / ne sait pas).
- 2 régénérations maximum ; annonce à l'enseignant en cas d'échec.
- Contre-épreuve et extraction confiées à Haiku 5.5 ; Sonnet 5.5 seulement si les essais le montrent nécessaire.
- Nombre d'items : 4 à 6 ; seuil de « notion clé » laissé à l'enseignant lors de la relecture de l'étape 2.
- Verrou limité aux notions clés (pas à toutes).

## Laissé à la construction

- Schémas JSON précis, nouvelles actions dans `api/generate.js`, tables `diff_*` éventuelles (la préamorce peut rester en session, sans conservation).
- Ergonomie exacte de la saisie par comptage (boutons +/−, tablette).
- Mesure de similarité utilisée dans les tests automatisés.

## Chantiers suivants

- Chantier 2 : mise en forme des ressources produites (police, interligne, zone de travail, consignes sur la même face) ; indépendant, s'appuie sur `src/lib/auLayout.js` existant.
- Complément OCR : à confirmer seulement si l'OCR existant ne couvre pas les cours scannés ou manuscrits réels.
- Références RISS à vérifier avant toute formulation sur la prise en compte des connaissances préalables ou l'engagement ; CAST 3.0 reste « hors RISS ».
