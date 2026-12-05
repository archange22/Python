/*!
 * SUN Language Corpus 1.0
 * Banque locale de formulations françaises. Les variantes servent à reconnaître
 * l'intention et le sujet ; elles ne sont jamais des preuves documentaires.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SunLanguageCorpus = api;
})(typeof window !== "undefined" ? window : (typeof self !== "undefined" ? self : this), function () {
  "use strict";
  const VERSION = "1.1.0";
  const GROUPS = {
    topic_python: [
      "Python", "syntaxe Python", "variables Python", "types de données",
      "nombres entiers", "nombres décimaux", "chaînes de caractères",
      "booléens Python", "conditions if else", "boucles for", "boucles while",
      "listes Python", "tuples Python", "dictionnaires Python", "fonctions Python",
      "paramètres de fonction", "valeurs de retour", "gestion des exceptions",
      "modules Python", "fichiers Python", "classes Python", "objets Python",
      "compréhensions de listes", "algorithmes Python"
    ],
    topic_ia: [
      "intelligence artificielle", "apprentissage automatique", "apprentissage profond",
      "réseaux de neurones", "neurones artificiels", "perceptron", "poids synaptiques",
      "biais neuronal", "fonctions d'activation", "couches cachées", "propagation avant",
      "rétropropagation", "descente de gradient", "fonction de perte", "surapprentissage",
      "sous-apprentissage", "classification automatique", "régression", "jeu de données",
      "préparation des données", "entraînement d'un modèle", "validation d'un modèle",
      "inférence", "modèles de langage", "tokenisation", "embeddings",
      "attention neuronale", "transformers", "évaluation d'une intelligence artificielle"
    ],
    topic_discord: [
      "Discord", "serveurs Discord", "bots Discord", "discord.js", "discord.py",
      "commandes slash", "permissions Discord", "rôles Discord", "salons Discord",
      "événements Discord", "intents Discord", "API Discord", "webhooks Discord",
      "modération Discord", "journaux d'un bot", "hébergement d'un bot",
      "sécurité d'un token", "tests d'un bot"
    ],
    topic_web: [
      "développement Web", "HTML", "balises HTML", "formulaires HTML", "CSS",
      "sélecteurs CSS", "mise en page CSS", "JavaScript", "fonctions JavaScript",
      "événements JavaScript", "DOM", "fetch et requêtes HTTP", "API Web",
      "asynchronisme JavaScript", "promesses JavaScript", "responsive design", "page Internet mobile", "affichage Web mobile", "site Internet",
      "accessibilité Web", "site Web responsive", "interface Web mobile", "applications Web progressives",
      "stockage local du navigateur", "Service Worker", "mise en cache Web",
      "sécurité Web"
    ],
    topic_documents: [
      "documents PDF", "extraction de texte PDF", "lecture de documents",
      "indexation documentaire", "recherche dans les fichiers", "catalogue documentaire",
      "métadonnées de documents", "provenance des sources", "citations documentaires",
      "bibliothèque de cours", "documents hors connexion", "importation de fichiers"
    ],
    topic_school: [
      "méthodes de révision", "organisation des devoirs", "préparation d'un examen",
      "prise de notes", "mémorisation d'une leçon", "compréhension d'un cours",
      "résolution d'un exercice", "planification scolaire", "gestion du temps d'étude",
      "préparation d'un exposé", "lecture active", "autoévaluation des connaissances",
      "apprentissage autonome", "méthode de travail"
    ],
    topic_math: [
      "mathématiques", "calcul mental", "addition", "soustraction", "multiplication",
      "division", "priorités opératoires", "fractions", "nombres décimaux",
      "nombres relatifs", "pourcentages", "proportionnalité", "règle de trois",
      "équations du premier degré", "équations du second degré",
      "développement algébrique", "factorisation", "puissances", "racines carrées",
      "géométrie plane", "périmètres", "aires", "volumes", "théorème de Pythagore",
      "théorème de Thalès", "trigonométrie", "statistiques", "moyenne et médiane",
      "probabilités", "fonctions mathématiques"
    ],
    topic_science: [
      "physique", "chimie", "biologie", "méthode scientifique",
      "hypothèses scientifiques", "expériences scientifiques", "mesures physiques",
      "unités du système international", "vitesse moyenne", "accélération",
      "force mécanique", "poids d'un objet", "énergie cinétique",
      "énergie potentielle", "loi d'Ohm", "puissance électrique", "pression",
      "masse volumique", "quantité de matière", "masse molaire",
      "équilibrage chimique", "atomes et molécules", "cellules biologiques",
      "écosystèmes"
    ],
    topic_culture: [
      "histoire mondiale", "histoire africaine", "histoire de la Côte d'Ivoire",
      "chronologie historique", "civilisations anciennes", "géographie mondiale",
      "géographie africaine", "continents", "pays et capitales",
      "cartes géographiques", "littérature", "genres littéraires",
      "analyse d'un récit", "culture générale", "patrimoine culturel"
    ],
    topic_language: [
      "grammaire française", "conjugaison française", "orthographe française",
      "ponctuation", "vocabulaire français", "synonymes", "antonymes", "homonymes",
      "accord du participe passé", "accord sujet verbe",
      "propositions subordonnées", "traduction français anglais",
      "vocabulaire anglais", "prononciation anglaise", "expressions idiomatiques", "correction de fautes", "faute d'orthographe",
      "correction de phrase", "erreurs de grammaire", "correction de texte",
      "construction d'une phrase"
    ],
    topic_writing: [
      "rédaction française", "introduction d'un texte", "conclusion d'un texte",
      "paragraphes argumentatifs", "organisation des idées", "résumé de texte",
      "reformulation d'une phrase", "correction grammaticale",
      "correction orthographique", "lettre formelle", "exposé oral", "argumentation"
    ],
    topic_daily: [
      "téléphone Android", "paramètres Android", "stockage du téléphone",
      "connexion Internet", "navigateur Web", "application mobile",
      "dépannage informatique", "gestion des fichiers",
      "installation d'une application", "problème de connexion"
    ],
    topic_general: [
      "culture numérique", "réflexion critique", "prise de décision",
      "résolution de problèmes", "communication claire", "organisation personnelle",
      "apprentissage d'une compétence", "explication d'une idée",
      "comparaison de possibilités", "compréhension d'une situation",
      "sécurité informatique", "mots de passe", "gestion des mots de passe",
      "authentification", "protection des comptes", "confidentialité numérique"
    ]
  };

  const TEMPLATES = [
    ["definition","C'est quoi {concept} ?"],
    ["definition","Que signifie {concept} ?"],
    ["definition","Peux-tu définir {concept} ?"],
    ["definition","Comment définir {concept} avec des mots simples ?"],
    ["definition","Quelle est la définition de {concept} ?"],
    ["definition","À quoi correspond exactement {concept} ?"],
    ["definition","Présente-moi {concept} en quelques phrases."],
    ["definition","Je cherche une définition claire de {concept}."],

    ["explanation","Explique-moi {concept} simplement."],
    ["explanation","Je ne comprends pas {concept}, peux-tu m'aider ?"],
    ["explanation","Aide-moi à comprendre {concept} étape par étape."],
    ["explanation","Comment expliquer {concept} à un débutant ?"],
    ["explanation","Je voudrais mieux comprendre {concept}."],
    ["explanation","Développe l'explication de {concept}."],
    ["explanation","Peux-tu présenter le principe de {concept} ?"],
    ["explanation","Explique le fonctionnement de {concept} sans compliquer."],

    ["purpose","À quoi sert {concept} ?"],
    ["purpose","Quel est le rôle de {concept} ?"],
    ["purpose","Pourquoi utilise-t-on {concept} ?"],
    ["purpose","Dans quel contexte peut-on utiliser {concept} ?"],
    ["purpose","Quel problème permet de résoudre {concept} ?"],
    ["purpose","Quel est l'intérêt de connaître {concept} ?"],
    ["purpose","Quand est-il pertinent de faire appel à {concept} ?"],
    ["purpose","Qu'apporte {concept} dans une situation concrète ?"],

    ["example","Donne-moi un exemple simple de {concept}."],
    ["example","Montre un exemple concret lié à {concept}."],
    ["example","Peux-tu illustrer {concept} par un exemple ?"],
    ["example","J'apprends {concept}, donne-moi une illustration."],
    ["example","À quoi ressemble {concept} dans la pratique ?"],
    ["example","Présente un petit cas pratique sur {concept}."],
    ["example","Fais un exemple guidé autour de {concept}."],
    ["example","Montre-moi comment reconnaître {concept} dans un exemple."],

    ["procedure","Comment utiliser {concept} correctement ?"],
    ["procedure","Quelles sont les étapes pour travailler sur {concept} ?"],
    ["procedure","Montre-moi une méthode pour appliquer {concept}."],
    ["procedure","Comment commencer avec {concept} ?"],
    ["procedure","Quelle démarche suivre pour comprendre {concept} ?"],
    ["procedure","Comment mettre {concept} en pratique ?"],
    ["procedure","Peux-tu détailler une procédure concernant {concept} ?"],
    ["procedure","Comment progresser pas à pas sur {concept} ?"],

    ["troubleshooting","Quelles erreurs faut-il éviter avec {concept} ?"],
    ["troubleshooting","Pourquoi peut-on se tromper en utilisant {concept} ?"],
    ["troubleshooting","Comment vérifier que {concept} est bien compris ?"],
    ["troubleshooting","Comment repérer une erreur liée à {concept} ?"],
    ["troubleshooting","Quels sont les pièges fréquents autour de {concept} ?"],
    ["troubleshooting","Aide-moi à corriger une difficulté sur {concept}."],
    ["troubleshooting","Comment diagnostiquer un problème concernant {concept} ?"],
    ["troubleshooting","Que dois-je contrôler lorsque j'utilise {concept} ?"],

    ["study","Quelles sont les bases à retenir sur {concept} ?"],
    ["study","Fais une fiche de révision sur {concept}."],
    ["study","Quels sont les points essentiels de {concept} ?"],
    ["study","Aide-moi à mémoriser les notions liées à {concept}."],
    ["study","Comment réviser efficacement {concept} ?"],
    ["study","Résume les éléments importants de {concept}."],
    ["study","Quelles connaissances faut-il avoir avant {concept} ?"],
    ["study","Propose une progression pour apprendre {concept}."],

    ["clarification","Peux-tu reformuler l'explication de {concept} ?"],
    ["clarification","Explique {concept} autrement, s'il te plaît."],
    ["clarification","Je veux une version plus facile de {concept}."],
    ["clarification","Rends l'explication de {concept} plus précise."],
    ["clarification","Peux-tu détailler les termes importants de {concept} ?"],
    ["clarification","Quelle différence faut-il faire dans la notion de {concept} ?"],
    ["clarification","Qu'est-ce que je dois comprendre en priorité sur {concept} ?"],
    ["clarification","Donne une explication courte puis détaillée de {concept}."]
  ];

  const STOP = new Set((
    "a au aux avec ce ces cette cet dans de des du elle en et eux il ils je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour qu que quelle quelles quels qui quoi sa sans se ses si son sous sur ta te tes toi ton toutes tout un une vos votre vous y est sont comme donc alors tres plus moins peut peux faire fais fait avoir etre c est"
  ).split(/\s+/));

  function normalize(value) {
    return String(value == null ? "" : value).toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘\x60´]/g, "'")
      .replace(/\bccmt\b/g, "comment").replace(/\bcmt\b/g, "comment")
      .replace(/\bbjr\b/g, "bonjour").replace(/\bslt\b/g, "salut")
      .replace(/\bcv\b/g, "ca va").replace(/\bstp\b/g, "s il te plait")
      .replace(/[^a-z0-9+#]+/g, " ").replace(/\s+/g, " ").trim();
  }
  const LEMMAS = new Map(Object.entries({
    fonctions:"fonction", variables:"variable", conditions:"condition", boucles:"boucle",
    listes:"liste", dictionnaires:"dictionnaire", neurones:"neurone", artificiels:"artificiel",
    artificielles:"artificielle", reseaux:"reseau", fractions:"fraction", pourcentages:"pourcentage",
    equations:"equation", statistiques:"statistique", probabilites:"probabilite", experiences:"experience",
    donnees:"donnee", modeles:"modele", parametres:"parametre", couches:"couche",
    fichiers:"fichier", documents:"document", sources:"source", citations:"citation",
    devoirs:"devoir", revisions:"revision", examens:"examen", lecons:"lecon",
    phrases:"phrase", fautes:"faute", erreurs:"erreur", expressions:"expression",
    antonymes:"antonyme", applications:"application", interfaces:"interface",
    corriger:"correction", corrige:"correction", corrigez:"correction",
    corrigee:"correction", corrigees:"correction", expliquer:"expliquer",
    explique:"expliquer", expliques:"expliquer", expliquez:"expliquer",
    fonctionne:"fonctionner", fonctionnent:"fonctionner", fonctionner:"fonctionner",
    apprendre:"apprendre", apprends:"apprendre", apprenez:"apprendre",
    balises:"balise", formulaires:"formulaire", evenements:"evenement",
    roles:"role", salons:"salon", serveurs:"serveur", bots:"bot"
  }));
  const KEEP_FINAL_S = new Set(["temps","cours","corps","plus","moins","sous","dans","apres","tres","fois","pays"]);
  function lemma(token) {
    if (LEMMAS.has(token)) return LEMMAS.get(token);
    if (token.length > 5 && token.endsWith("s") && !KEEP_FINAL_S.has(token)) return token.slice(0,-1);
    return token;
  }
  function tokenize(value) {
    return Array.from(new Set(normalize(value).split(" ")
      .filter(token => token.length > 1 && !STOP.has(token)).map(lemma)));
  }

  const entries = [];
  const seen = new Set();
  const postings = new Map();
  const conceptLabels = new Map();
  const labelCounts = Object.create(null);

  Object.entries(GROUPS).forEach(([label, concepts]) => {
    concepts.forEach(concept => {
      const conceptTokens = tokenize(concept);
      conceptTokens.forEach(token => {
        if (!conceptLabels.has(token)) conceptLabels.set(token, new Set());
        conceptLabels.get(token).add(label);
      });
      TEMPLATES.forEach(([intent, template]) => {
        const phrase = template.replace(/\{concept\}/g, concept);
        const key = normalize(phrase);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const tokens = tokenize(phrase);
        const entry = { id: entries.length, label, concept, intent, phrase, tokens,
          conceptTokens, tokenSet: new Set(tokens) };
        entries.push(entry);
        labelCounts[label] = (labelCounts[label] || 0) + 1;
        tokens.forEach(token => {
          if (!postings.has(token)) postings.set(token, []);
          postings.get(token).push(entry.id);
        });
      });
    });
  });

  const ALIASES = {
    topic_python: ["python","langage python","coder en python"],
    topic_ia: ["ia","intelligence artificielle"],
    topic_discord: ["discord","bot discord","bots discord"],
    topic_web: ["web","site web","developpement web","creation de site"],
    topic_documents: ["pdf","documents","recherche documentaire"],
    topic_school: ["ecole","etudes","devoirs","revision","revisions"],
    topic_math: ["math","maths","mathematiques","mathematique","calcul"],
    topic_science: ["science","sciences","physique","chimie","biologie"],
    topic_culture: ["histoire","geographie","culture generale"],
    topic_language: ["francais","anglais","grammaire","conjugaison","traduction"],
    topic_writing: ["redaction","ecriture","resume","argumentation"],
    topic_daily: ["android","telephone","smartphone","depannage"],
    topic_general: ["reflexion","organisation personnelle"]
  };
  const aliasIndex = new Map();
  Object.entries(ALIASES).forEach(([label, aliases]) => aliases.forEach(alias => {
    const key = normalize(alias);
    if (key) aliasIndex.set(key, label);
  }));

  function match(value) {
    const normalized = normalize(value);
    if (!normalized) return null;
    const direct = aliasIndex.get(normalized);
    if (direct) return {
      accepted: true, label: direct, confidence: 0.68, score: 1,
      queryCoverage: 1, phrase: null, concept: normalized,
      terms: tokenize(normalized), intent: "direct-alias", source: "alias"
    };

    const queryTokens = tokenize(normalized);
    if (!queryTokens.length) return null;
    if (queryTokens.length === 1) {
      const labels = conceptLabels.get(queryTokens[0]);
      if (labels && labels.size === 1) {
        const label = Array.from(labels)[0];
        return {
          accepted: true, label, confidence: 0.6, score: 0.76,
          queryCoverage: 1, phrase: null, concept: queryTokens[0],
          terms: [queryTokens[0]], intent: "single-concept", source: "concept"
        };
      }
    }

    const candidateHits = new Map();
    queryTokens.forEach(token => (postings.get(token) || []).forEach(id => {
      candidateHits.set(id, (candidateHits.get(id) || 0) + 1);
    }));
    if (!candidateHits.size) return null;

    const labelBest = new Map();
    candidateHits.forEach((hits, id) => {
      const entry = entries[id];
      const overlap = hits;
      const queryCoverage = overlap / queryTokens.length;
      const phraseCoverage = overlap / Math.max(1, entry.tokens.length);
      const score = 0.74 * queryCoverage + 0.26 * phraseCoverage;
      const previous = labelBest.get(entry.label);
      if (!previous || score > previous.score) labelBest.set(entry.label, {
        label: entry.label, score, queryCoverage, phraseCoverage, overlap, entry
      });
    });

    const sorted = Array.from(labelBest.values()).sort((a,b)=>b.score-a.score);
    const best = sorted[0], second = sorted[1];
    const margin = best.score - (second ? second.score : 0);
    const confidence = Math.max(0, Math.min(0.72,
      0.42 + best.score * 0.34 + Math.min(0.12, margin * 0.25)
    ));
    const accepted = best.overlap >= Math.min(2, queryTokens.length) &&
      best.queryCoverage >= 0.34 && best.score >= 0.36 &&
      (!second || margin >= 0.015 || best.queryCoverage >= 0.72);

    return {
      accepted, label: accepted ? best.label : null, candidateLabel: best.label,
      confidence: Number(confidence.toFixed(4)), score: Number(best.score.toFixed(4)),
      queryCoverage: Number(best.queryCoverage.toFixed(4)),
      phraseCoverage: Number(best.phraseCoverage.toFixed(4)),
      margin: Number(margin.toFixed(4)), phrase: best.entry.phrase,
      concept: best.entry.concept, intent: best.entry.intent,
      terms: best.entry.conceptTokens, source: "generated-phrase-index"
    };
  }

  const conceptCount = Object.values(GROUPS).reduce((sum, items) => sum + items.length, 0);
  const stats = Object.freeze({
    version: VERSION, phrases: entries.length, concepts: conceptCount,
    templates: TEMPLATES.length, labels: Object.keys(GROUPS).length, unique: seen.size,
    byLabel: Object.freeze({ ...labelCounts })
  });

  return Object.freeze({
    version: VERSION, match, normalize, tokenize, stats,
    labels: Object.freeze(Object.keys(GROUPS))
  });
});
