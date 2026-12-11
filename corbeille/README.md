# Sun IA

Sun IA est une application web progressive (PWA) à identité solaire. Sa page principale contient un assistant local expérimental, les formations, une bibliothèque de cours et la Console Python 3.

## Sun Brain — assistant documentaire local expérimental 0.1.0

- Un réseau neuronal artificiel local à propagation avant, avec 24 neurones cachés, entraîné sur 224 formulations françaises réparties entre huit intentions de conversation et treize familles de sujets ; ses poids sont conservés localement après le premier entraînement.
- Classification neuronale de huit intentions sociales et de treize familles de sujets : Python, IA, Discord, Web, documents/PDF, études, mathématiques, sciences, culture, langues, rédaction, dépannage et discussion générale.
- Analyse de mots, bigrammes, préfixes, suffixes et trigrammes de caractères pour mieux reconnaître les variantes d’écriture, les abréviations et les formulations proches.
- Indexation locale de 49 chemins documentaires configurés : 39 leçons de cours, quatre supports PDF au format Markdown et six fichiers de connaissances. Les imports du catalogue ne sont chargés qu'après revue explicite et présence des métadonnées de provenance, de licence, d'extraction et d'empreinte.
- Recherche documentaire pondérée (BM25), normalisation de plusieurs abréviations françaises, rapprochement de synonymes techniques et léger signal de routage issu de la classification neuronale.
- Analyse du type de demande : définition, explication, comparaison, procédure ou exemple ; contexte enrichi pour les demandes de suivi courtes.
- Moteur linguistique local `sun-understanding.js` : normalisation du français, lemmatisation légère, détection des négations, des actes de langage et des types de demandes.
- Graphe sémantique version 1.1.0 : 44 concepts et relations typées et orientées couvrant Python, IA, réseaux neuronaux, Discord, Web et documents ; extraction de relations textuelles et chemins multi-niveaux, avec garde-fou contre les liens inventés par simple cooccurrence.
- Expansion sémantique prudente des requêtes et routage thématique connectés à Sun Brain ; les termes ajoutés restent pondérés et ne remplacent pas les preuves documentaires.
- Composition de réponses à partir de phrases pertinentes extraites de plusieurs sections, avec attribution des fichiers sources ; les comparaisons HTML/CSS/JavaScript et les procédures multi-étapes sont prises en charge.
- Extraction d'exemples de code issus des cours, présentés avant leur explication.
- Suivi du contexte pour les demandes de précision et réponse de non-connaissance lorsque les sources sont insuffisantes.
- Réponse de non-connaissance explicite lorsque les cours ne contiennent pas de passage suffisamment pertinent.
- Tests de non-régression du moteur et de l'interface dans `tests/sun-brain.test.cjs` et `tests/sun-ui.test.cjs`, avec vérification de l'index, du cache hors connexion, du rendu et de la syntaxe JavaScript.
- Historique des conversations conservé sur l’appareil.
- Aucun service d’IA externe, aucune clé API et aucun grand modèle de langage.

**Limite importante :** SUN dispose maintenant d'un planificateur sémantique et d'un moteur de rédaction français qui organise les sous-questions, compare les passages, relie les éléments disponibles et formule une synthèse avec ses propres transitions. Ce n'est toujours pas un grand modèle de langage : le moteur n'apprend pas encore à prédire librement le prochain mot et ne possède pas une connaissance générale du monde. Il ne doit pas inventer les faits absents de ses sources. Les conversations ne mettent pas automatiquement à jour les poids du réseau neuronal.

Les fichiers principaux sont `sun-understanding.js` (analyse linguistique et graphe de concepts), `sun-brain.js` (classification neuronale et recherche documentaire), `sun-ia.js` (interface de discussion) et `sun-ia.css` (présentation).

### Archive synthétique historique (hors index documentaire)

- L'ancien corpus synthétique de discussion est conservé comme artefact historique du projet, mais il est explicitement exclu de l'index documentaire et du cache des imports approuvés.
- Il ne constitue pas une source documentaire vérifiée et n'est pas utilisé pour apprendre à partir des échanges avec les utilisateurs.
- Les domaines sans document validé peuvent être reconnus comme sujets possibles, mais Sun doit s'abstenir de présenter une réponse comme documentée lorsqu'aucune source locale pertinente n'existe.
- Sun Brain peut charger jusqu'à 50 documents Markdown supplémentaires dans `knowledge/imported/` uniquement si le catalogue indique une approbation et une revue explicites, un auteur ou organisme, une source canonique HTTPS, une langue, une licence exacte et son URL, un état et une méthode d'extraction, une date de collecte et une empreinte SHA-256.
- Le Service Worker v25 applique les mêmes exigences avant de mettre en cache les textes et PDF importés. Les cours et fiches documentaires intégrés restent disponibles selon le cache hors connexion existant.
- Les archives synthétiques ne sont pas supprimées ; leur statut de publication est désactivé. Le script qui reconstruit le PDF conserve également cet état et ne peut pas les réapprouver automatiquement.

### Importer un autre PDF

Le moteur d'importation local accepte les PDF contenant une véritable couche texte. Il limite les fichiers à 30 Mo et 500 pages, extrait et normalise le texte, regroupe les passages sous les titres de chapitres, indique les pages sources et bloque l'indexation lorsqu'il repère des marqueurs d'e-mail, de téléphone ou de secrets. Sans validation, il ne produit qu'un aperçu dans `knowledge/staging/`.

Exemple après vérification manuelle de l'aperçu et de la licence :

```bash
python scripts/ingest_pdf_knowledge.py mon-document.pdf \
  --title "Guide de programmation" \
  --topic "Python et programmation" \
  --source "Documentation officielle Python" \
  --source-url "https://docs.python.org/3/" \
  --author "Python Software Foundation" \
  --language "en" \
  --license "Python Software Foundation License Version 2" \
  --license-url "https://docs.python.org/3/license.html" \
  --approve --publish-public
```

L'import crée d'abord un aperçu dans `knowledge/staging/`, dossier ignoré par Git. Pour valider un document, renseigne l'auteur ou l'organisme, l'URL canonique de la source, la langue et l'URL de la licence exacte. La date de publication reste facultative lorsqu'elle est inconnue ; la date de collecte est enregistrée automatiquement. Le script vérifie la présence et la forme HTTPS des URL, mais ne vérifie pas lui-même les droits d'auteur ni la permission de redistribution : cette vérification reste humaine et doit précéder `--approve`. Cette option enregistre la revue sans publier. Pour copier le fichier, son texte extrait et sa référence dans le dépôt public, il faut aussi indiquer explicitement `--publish-public`. N'utilise cette option que si la redistribution est autorisée ; les documents privés doivent rester hors du dépôt public. Les PDF scannés ou constitués d'images sont refusés et nécessitent un OCR séparé qui n'est pas encore intégré. Le contrôle automatique des marqueurs sensibles ne garantit pas qu'un document ne contient aucune donnée personnelle : une lecture humaine reste obligatoire.

**Limite :** le réseau neuronal classe huit intentions et treize familles de sujets ; il ne devient pas un grand modèle de langage génératif. Un sujet reconnu sans document local validé ne suffit pas à produire une réponse : Sun doit signaler l'absence de preuve. Les poids ne sont pas entraînés sur les conversations des utilisateurs.

## Formations et bibliothèque

Les contenus pédagogiques restent accessibles depuis l’application :

- Python
- Intelligence artificielle
- Discord et création de bots
- Création de sites Web (HTML, CSS et JavaScript)

Les sources sont organisées dans \`courses/<parcours>/lesson-NN.md\`. Les cours et PDF d’intelligence artificielle sont conservés. Les PDF associés sont générés par le workflow \`.github/workflows/build-course-pdfs.yml\`.

### Base documentaire complémentaire de Sun

Les fiches originales du dossier `knowledge/` sont indexées localement par Sun Brain et mises en cache par le Service Worker. Elles synthétisent des notions issues de documentations officielles, avec leurs références dans `knowledge/SOURCES.md`.

Sun Brain indexe le texte Markdown validé. Pour un PDF, le script local `ingest_pdf_knowledge.py` extrait d'abord la couche texte avec pypdf, vérifie la qualité et crée un aperçu structuré ; l'application n'analyse pas directement les octets du PDF dans le navigateur. Les documents ajoutés dans le catalogue ne sont disponibles hors connexion qu'après téléchargement et mise en cache sur l'appareil.

## Console Python 3

La Console Python 3 (\`apps/python-console-3/\`) reste une application indépendante. Elle utilise CPython avec Pyodide/WebAssembly. Une première initialisation en ligne est nécessaire pour mettre son moteur Python en cache ; les scripts utilisant les ressources déjà téléchargées peuvent ensuite fonctionner hors connexion.

## Données et confidentialité

Les conversations et le prénom éventuellement fourni sont conservés dans le stockage local du navigateur. Le moteur Sun Brain lit les fichiers pédagogiques hébergés avec l’application et le Service Worker les met en cache pour un usage hors connexion après leur téléchargement. Aucun texte de conversation n’est envoyé à une API externe.

## Installation

Sun IA peut être installé depuis un navigateur compatible sous forme de PWA. Cette version ne fournit pas encore de fichier APK indépendant. Une publication sur Google Play nécessitera une étape distincte de packaging, de signature et de vérification des exigences Google.

## Contact

archangekouaho@gmail.com

## Site

https://archange22.github.io/Python/

### Architecture linguistique, génération et apprentissage de Sun IA — 1.1.0

Le moteur associe maintenant cinq modules locaux complémentaires :

- **Compréhension linguistique (sun-language.js)** : normalisation du français courant, repérage des intentions, détection des négations, contraintes et formats demandés, repérage des demandes de suivi et suggestions de correction pour certaines fautes simples.
- **Génération neuronale (sun-generator.js)** : petit MLP à fenêtre de trois tokens, embeddings, couche cachée et prédiction du token suivant. Le modèle initial contient environ 15 800 paramètres et apprend sur un corpus réduit, sans modèle préentraîné ni API externe. Un filtre conservateur rejette les sorties de faible confiance : la génération libre est un prototype expérimental, pas encore un rédacteur généraliste fiable.
- **Apprentissage contrôlé (sun-learning.js)** : formulaire permettant d'ajouter manuellement des exemples question/réponse originaux ou autorisés, avec confirmation humaine explicite, limite de 80 exemples, rejet de contenus sensibles et réentraînement avec répétition du corpus initial pour limiter l'oubli. Les poids versionnés sont enregistrés localement et rechargés lors des sessions suivantes.
- **Mémoire et contexte (sun-memory.js)** : nettoyage de l'historique transmis par la conversation, fenêtre bornée à 8 tours, limite de contenu, expiration des messages anciens (6 heures par défaut) et résolution des demandes de suivi à partir du dernier message utilisateur pertinent. L'historique persistant reste celui de la conversation locale dans l'application ; ce module ne transforme pas les échanges en données d'entraînement.
- **Sélection des preuves (sun-evidence.js)** : classement lexical des passages, couverture de la question, correspondance des titres, provenance des fichiers, suppression des doublons et rejet des éléments trop faibles.
- **Planification et rédaction (sun-response.js)** : décomposition des questions, groupement des preuves par sous-question, contrôle des contradictions, puis rédaction d'une synthèse française avec transitions propres et limites explicites lorsque des informations manquent.

sun-brain.js orchestre ces modules. La rédaction structurée (sun-response.js) organise les éléments documentés par question, type de demande et étapes, tout en conservant les sources et les limites. La génération libre est distincte : le MLP prédit les tokens suivants, mais son vocabulaire et son corpus sont modestes. Le modèle est réellement neuronal et entraînable, mais ce n'est ni un Transformer ni un LLM généraliste. Il ne faut pas le confondre avec un modèle de niveau ChatGPT.

Les tests couvrent l'analyse linguistique, les intentions et corrections simples, la sélection des preuves, la rédaction structurée, le filtre de qualité des brouillons neuronaux, l'apprentissage approuvé, le rechargement des poids et l'abstention en l'absence de preuves.

### Corpus français et mathématiques — 1.0.0

Le fichier knowledge/french-math-foundations.md ajoute un corpus original de **8 009 mots**, prioritairement en français. Il contient des formulations et expressions courantes, des explications de grammaire et de vocabulaire, ainsi que des notions mathématiques illustrées : opérations, fractions, pourcentages, équations, géométrie, fonctions, statistiques, probabilités et conversions d'unités. Sun l'indexe comme un document local, l'utilise dans la sélection des preuves et le conserve dans le cache hors connexion.

Le nombre demandé de 555 000 à 1 000 000 mots n'est pas atteint dans cette version. Produire rapidement un volume de cette taille par répétition ou génération de phrases artificielles gonflerait le fichier sans améliorer la fiabilité. Le corpus doit être élargi par domaines et par lots documentés, avec relecture, exemples variés, tests de couverture et références. Ce fichier n'est pas un entraînement de poids neuronaux et ne transforme pas Sun en grand modèle de langage.

### Modules de raisonnement local

- sun-reasoning.js : calculs, équations, conversions, physique, chimie et logique. Les équations et évaluations de fonctions sont accompagnées d'étapes et d'une vérification numérique.
- sun-code.js : interprétation statique d'exemples Python simples avec \`print()\`, génération de petits exemples guidés et correction de quelques erreurs de syntaxe fréquentes. Ce module n'exécute pas arbitrairement le code utilisateur et ne remplace pas un véritable interpréteur Python.
- sun-understanding.js : graphe sémantique français étendu aux notions de produit nul, substitution dans une fonction, sortie Python, génération et correction de code.
- sun-deliberation.js : décomposition et reformulation bornée d'une question. SUN effectue au plus trois passes de recherche locale au total et classe les résultats selon la couverture des éléments demandés.
- sun-memory.js : fenêtre de conversation bornée, expiration des messages, résolution des demandes de suivi et stockage local de notes uniquement lorsqu'elles sont explicitement enregistrées par l'application. Les notes peuvent être recherchées, oubliées ou effacées.
- sun-evidence.js : classement lexical et contextuel, couverture des termes, diversité des sources, déduplication, provenance obligatoire et signalement de conflits linguistiques possibles.
- sun-response.js : assemblage de réponses en français à partir de passages sourcés, avec distinction entre une et plusieurs sources et abstention lorsqu'aucune preuve exploitable n'est fournie.
- sun-brain.js orchestre les modules et expose des fonctions de gestion contrôlée de la mémoire. L'historique de conversation n'est pas ajouté automatiquement au corpus.

Les capacités de code de cette version sont volontairement ciblées sur des cas pédagogiques simples. Pour exécuter et déboguer n'importe quel programme Python, SUN devra être relié à un véritable interpréteur isolé et à une suite de tests. Les reformulations supplémentaires augmentent le travail de recherche, mais ne créent pas à elles seules de nouvelles connaissances.

La génération libre est disponible comme brouillon expérimental lorsqu'aucune preuve documentaire n'est trouvée. Les conversations ne sont jamais utilisées automatiquement comme données d'entraînement. Pour ajouter un exemple, le développeur doit appeler l'API d'apprentissage avec une validation humaine explicite. Le modèle est stocké localement et son entraînement peut demander du temps sur un téléphone d'entrée de gamme.


### SUN Brain 0.0.5 — première mesure indépendante

Le benchmark de référence contient 39 questions inédites réparties sur 13 catégories (trois formulations par catégorie). Lors de la mesure initiale :

- couverture du classificateur : 97,4 % (38 questions acceptées sur 39) ;
- exactitude parmi les questions acceptées : 97,4 % (37 prédictions correctes sur 38) ;
- F1 macro : 0,958.

Ces valeurs constituent une ligne de base diagnostique, pas une preuve de performance générale : le jeu d'essai est petit et les formulations restent limitées. Les catégories Python et école présentaient notamment un rappel de 0,667 chacune. Il faut élargir le jeu de test avant de fixer un objectif de qualité.

### SUN Brain 0.0.6 — compréhension lexicale française

- Le classificateur distingue les correspondances exactes des indices de sous-mots fondés sur les trigrammes de caractères.
- Une formulation légèrement mal orthographiée peut être reconnue lorsqu'elle conserve plusieurs indices lexicaux cohérents ; une entrée sans preuve suffisante reste rejetée.
- Les diagnostics exposent séparément la couverture des mots exacts et celle des correspondances approximatives.
- Le lexique linguistique ajoute des formes françaises fréquentes (conjugaisons, pluriels et variantes) afin de rapprocher certains mots de leur lemme.
- Les tests vérifient la tolérance à une faute de frappe, le rejet d'entrées aléatoires et plusieurs formes morphologiques.

**Limite :** cette étape ne fournit ni analyse grammaticale complète, ni compréhension fiable de toutes les fautes, expressions idiomatiques ou synonymes. Les trigrammes peuvent rapprocher des mots de forme voisine sans en comprendre le sens ; le garde-fou lexical et l'abstention restent donc nécessaires.


### SUN Brain 0.0.7 — raisonnement sémantique

- Les relations extraites du texte portent une polarité positive ou négative ; une phrase comme « X n'utilise pas Y » ne doit plus être interprétée comme une relation positive.
- Le graphe distingue les relations explicites du texte des liens déjà présents dans le graphe de concepts.
- Les propositions opposées sur une même relation sont exposées dans un diagnostic de contradiction, sans choisir arbitrairement une version.
- Une demande composée avec « puis », « ensuite », « mais » ou « et aussi » peut être décomposée en sous-questions avec leur type et les concepts détectés.

**Limite :** la contradiction détectée est une opposition de relations représentées par les règles du graphe ; ce n'est pas une vérification de vérité générale. Les nuances, ironies, citations et négations complexes peuvent encore nécessiter une analyse humaine.


### SUN Brain 0.0.8 — mémoire intégrée à la recherche

- Les notes explicitement mémorisées sont recherchées avec la question courante.
- Les notes pertinentes ajoutent des termes de contexte faiblement pondérés au classement documentaire ; elles ne sont jamais injectées comme preuves ni présentées comme sources.
- Les diagnostics de recherche indiquent les notes consultées par identifiant, catégorie et score de correspondance.
- Une commande conversationnelle permet de retrouver des notes liées à un sujet, en plus de la liste complète et des commandes d'oubli déjà présentes.

**Limite :** la mémoire reste locale à l'appareil et repose sur des correspondances lexicales simples. Elle ne constitue pas une mémoire sémantique universelle et ne doit pas être traitée comme une source factuelle vérifiée.


### SUN Brain 0.0.9 — recherche hybride BM25 et graphe sémantique

- Le classement conserve BM25 comme signal lexical principal.
- Les concepts du moteur linguistique peuvent ajouter une expansion limitée à un niveau de voisinage dans le graphe.
- Les termes sémantiques reçoivent un poids bas et plafonné ; ils ne remplacent pas les mots de la question et n'augmentent pas sa couverture lexicale.
- Les résultats exposent les termes sémantiques développés, le nombre de correspondances dans les documents et leur score dédié.
- Les notes mémorisées restent une troisième source de contexte faiblement pondérée et ne sont jamais comptées comme documents.

**Limite :** cette recherche est hybride au sens BM25 + graphe de concepts et expansion lexicale pondérée. Elle n'utilise pas d'embeddings neuronaux denses ni de modèle vectoriel entraîné ; ses associations restent limitées aux relations explicitement codées dans le graphe.


### SUN Brain 0.1.0 — compréhension, planification et rédaction

- Un tokenizer français normalise les accents et conserve la ponctuation.
- Le moteur analyse la question et récupère les sous-questions déjà identifiées par le moteur linguistique.
- Il classe les passages documentaires, répartit les preuves entre les différentes parties de la demande et repère les parties qui restent sans réponse suffisante.
- Il construit un plan de raisonnement vérifiable : compréhension, décomposition, sélection des preuves, contrôle de contradictions et rédaction.
- Le rédacteur formule ses propres introductions, transitions, explications de structure et limites ; il utilise les passages sourcés pour les affirmations factuelles.
- Il peut produire une réponse partielle lorsqu'une partie de la demande n'est pas documentée, au lieu de prétendre tout savoir.
- Les notes personnelles mémorisées restent séparées des preuves documentaires.

**Limite fondamentale :** cette 0.1.0 est un moteur de raisonnement symbolique et de rédaction guidée, pas encore un modèle neuronal génératif entraîné à écrire librement. Ses formulations sont composées par un moteur local et ses faits proviennent du corpus vérifié. Un petit modèle neuronal génératif autonome reste l'étape suivante ; il nécessitera un corpus d'entraînement préparé, un entraînement reproductible et des tests de qualité avant de remplacer ce rédacteur contrôlé.



### SUN — modèle autorégressif expérimental 2.1.0

Le générateur expérimental comprend maintenant un **RNN causal** qui prédit le token suivant et réinjecte chaque token produit dans son état récurrent. Son entraînement utilise la rétropropagation à travers les séquences (BPTT), un tokenizer français en sous-mots BPE et une séparation déterministe des textes en ensembles d'entraînement, de validation et de test.

Le tokenizer conserve les accents, les apostrophes, les nombres et la ponctuation. Les fragments de mots sont appris à partir du texte d'entraînement, au lieu de réserver la majeure partie du vocabulaire à des mots entiers. Le vocabulaire et les poids sont sauvegardés localement avec une empreinte du corpus ; ils sont rechargés uniquement lorsque le corpus et la version du tokenizer correspondent.

La base d'entraînement combine :
- un corpus original français du projet, identifié dans le fichier sun-training-corpus.js comme CC0-1.0 ;
- les exemples question/réponse intégrés au modèle ;
- jusqu'à 128 phrases documentaires propres extraites des cours et des documents locaux chargés et examinés ;
- les exemples supplémentaires explicitement approuvés par une personne.

Le corpus original est volontairement un **socle de départ**, pas un grand corpus linguistique. L'archive synthétique historique de discussion reste exclue de l'entraînement documentaire. Les documents ne doivent être redistribués ou utilisés que si leur licence le permet.

L'évaluation mesure la perte et la perplexité sur un jeu de test séparé, puis génère dix brouillons à partir de questions inédites. La perplexité mesure la prédiction des tokens, pas la véracité ni la pertinence sémantique. Le score automatique ne remplace donc pas une notation humaine. **Le RNN reste désactivé comme source de réponses de production** tant que ses sorties inédites n'ont pas été évaluées humainement ; SUN conserve le générateur précédent comme solution de repli et continue de privilégier les passages documentaires sourcés.

API de diagnostic exposées par SunBrain : autoregressiveGenerationStatus() et evaluateAutoregressiveGeneration(). L'entraînement manuel passe par trainGenerationModel(). Le nouveau modèle n'utilise aucun LLM préentraîné, aucune API payante et ne transforme pas encore SUN en assistant généraliste de niveau ChatGPT.


## SUN V1 — Transformer principal

Le moteur de génération actif est désormais le Transformer causal ONNX de SUN V1. L'ancien générateur MLP et l'ancien RNN autorégressif ne sont plus instanciés et ne servent plus de solution de repli. Le module de raisonnement mathématique et le RAG restent disponibles comme outils connectés au Transformer.

**État : intégration logicielle en attente des poids entraînés.** Le dépôt ne contient pas encore de checkpoint ni de fichier ONNX entraîné. Le notebook et le code source de formation sont fournis dans le paquet SUN V1 séparé ; il faut exécuter l'entraînement, l'évaluation, l'export et les essais Android avant que l'assistant puisse répondre aux questions générales. En attendant, les calculs pris en charge restent disponibles et les autres demandes affichent clairement que le Transformer manque. Aucune réponse n'est générée par l'ancien MLP/RNN.

Le runtime web est chargé par `sun-v1-loader.js` depuis `sun-v1-runtime.js.gz`. Les fichiers de modèle attendus sont décrits dans `sun-v1/model/README.md`.
