"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { before, test } = require("node:test");
const codeModule = require("../sun-code.js");
const deliberationModule = require("../sun-deliberation.js");

const ROOT = path.resolve(__dirname, "..");
const DOCUMENTS = [
  "courses/ia/lesson-01.md",
  "courses/ia/lesson-02.md",
  "courses/ia/lesson-03.md",
  "courses/ia/lesson-04.md",
  "courses/ia/lesson-05.md",
  "courses/ia/lesson-06.md",
  "courses/ia/lesson-07.md",
  "courses/ia/lesson-08.md",
  "courses/ia/lesson-09.md",
  "courses/ia/lesson-10.md",
  "courses/python/lesson-05.md",
  "courses/python/lesson-06.md",
  "courses/python/lesson-07.md",
  "courses/python/lesson-08.md",
  "courses/python/lesson-09.md",
  "courses/python/lesson-10.md",
  "courses/python/lesson-11.md",
  "courses/python/lesson-12.md",
  "courses/python/lesson-13.md",
  "courses/discord/lesson-01.md",
  "courses/discord/lesson-02.md",
  "courses/discord/lesson-03.md",
  "courses/discord/lesson-04.md",
  "courses/discord/lesson-05.md",
  "courses/discord/lesson-06.md",
  "courses/discord/lesson-07.md",
  "courses/discord/lesson-08.md",
  "courses/discord/lesson-09.md",
  "courses/discord/lesson-10.md",
  "courses/web/lesson-01.md",
  "courses/web/lesson-02.md",
  "courses/web/lesson-03.md",
  "courses/web/lesson-04.md",
  "courses/web/lesson-05.md",
  "courses/web/lesson-06.md",
  "courses/web/lesson-07.md",
  "courses/web/lesson-08.md",
  "courses/web/lesson-09.md",
  "courses/web/lesson-10.md",
  "pdf/lecon-01.md",
  "pdf/lecon-02.md",
  "pdf/lecon-03.md",
  "pdf/lecon-04.md",
  "knowledge/python-practice.md",
  "knowledge/ia-foundations.md",
  "knowledge/web-practices.md",
  "knowledge/discord-development.md",
  "knowledge/security-and-privacy.md",
  "knowledge/french-math-foundations.md"
];

const values = new Map();
let storageWrites = 0;
const localStorage = {
  getItem(key) {
    return values.has(key) ? values.get(key) : null;
  },
  setItem(key, value) {
    storageWrites += 1;
    values.set(key, String(value));
  }
};

const requestedPaths = [];
async function localFetch(input) {
  const request = String(input);
  requestedPaths.push(request);
  if (!request.startsWith("./")) {
    return { ok: false, status: 400, text: async () => "" };
  }

  if (request === "./knowledge/catalog.json") {
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        version: 1,
        documents: [
          {
            id: "approved-test",
            title: "Guide PDF de test synthétique",
            discipline: "documents",
            author_organization: "Organisme fictif de test",
            canonical_source_url: "https://docs.python.org/3/",
            language: "fr",
            license: "CC BY 4.0",
            license_url: "https://creativecommons.org/licenses/by/4.0/",
            format: "pdf",
            extraction_status: "text_layer_extracted",
            extraction_method: "pypdf",
            collection_date: "2026-11-28",
            publication_date: "2026-11-20",
            sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            reviewed: true,
            verification_status: "manual_review_complete_approved_for_publication",
            approved: true,
            path: "knowledge/imported/test-approved.md"
          },
          { id: "placeholder-license", approved: true, reviewed: true, verification_status: "manual_review_complete_approved_for_publication", title: "Test", discipline: "test", author_organization: "Test", canonical_source_url: "https://docs.python.org/3/", language: "fr", license: "Unknown", license_url: "https://creativecommons.org/licenses/by/4.0/", format: "pdf", extraction_status: "text_layer_extracted", extraction_method: "pypdf", collection_date: "2026-11-28", sha256: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", path: "knowledge/imported/test-placeholder-license.md" },
          { id: "reserved-source", approved: true, reviewed: true, verification_status: "manual_review_complete_approved_for_publication", title: "Test", discipline: "test", author_organization: "Test", canonical_source_url: "https://docs.example.org/guide", language: "fr", license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", format: "pdf", extraction_status: "text_layer_extracted", extraction_method: "pypdf", collection_date: "2026-11-28", sha256: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc", path: "knowledge/imported/test-reserved-source.md" },
          { id: "invalid-collection-date", approved: true, reviewed: true, verification_status: "manual_review_complete_approved_for_publication", title: "Test", discipline: "test", author_organization: "Test", canonical_source_url: "https://docs.python.org/3/", language: "fr", license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", format: "pdf", extraction_status: "text_layer_extracted", extraction_method: "pypdf", collection_date: "2026-02-31", sha256: "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd", path: "knowledge/imported/test-invalid-date.md" },
          { id: "failed-extraction", approved: true, reviewed: true, verification_status: "manual_review_complete_approved_for_publication", title: "Test", discipline: "test", author_organization: "Test", canonical_source_url: "https://docs.python.org/3/", language: "fr", license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", format: "pdf", extraction_status: "failed", extraction_method: "pypdf", collection_date: "2026-11-28", sha256: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", path: "knowledge/imported/test-failed-extraction.md" },
          { id: "discussion-global-v0.0.2", approved: true, path: "knowledge/imported/discussion-global-v0.0.2.md" },
          { id: "pending-test", approved: false, path: "knowledge/imported/test-pending.md" },
          { id: "unsafe-test", approved: true, path: "../private.md" }
        ]
      })
    };
  }

  if (request === "./knowledge/imported/test-approved.md") {
    return {
      ok: true,
      status: 200,
      text: async () => [
        "# Guide PDF et indexation",
        "",
        "## Extraction et organisation des chapitres",
        "",
        "Ouvrir un PDF textuel, extraire son texte, organiser les informations par chapitres et sujets, vérifier la qualité de l'extraction, puis ajouter les connaissances approuvées au moteur de recherche local.",
        "",
        "## Disponibilité hors connexion",
        "",
        "Le texte validé et le PDF associé sont conservés dans les caches locaux pour être consultés sans réseau."
      ].join("\n")
    };
  }

  const relative = request.slice(2);
  const filePath = path.resolve(ROOT, relative);
  if (!filePath.startsWith(ROOT + path.sep) || !fs.existsSync(filePath)) {
    return { ok: false, status: 404, text: async () => "" };
  }

  return {
    ok: true,
    status: 200,
    text: async () => fs.readFileSync(filePath, "utf8")
  };
}

function createBrain() {
  const source = fs.readFileSync(path.join(ROOT, "sun-brain.js"), "utf8");
  const understandingSource = fs.readFileSync(path.join(ROOT, "sun-understanding.js"), "utf8");
  const languageSource = fs.readFileSync(path.join(ROOT, "sun-language.js"), "utf8");
  const generatorSource = fs.readFileSync(path.join(ROOT, "sun-generator.js"), "utf8");
  const learningSource = fs.readFileSync(path.join(ROOT, "sun-learning.js"), "utf8");
  const memorySource = fs.readFileSync(path.join(ROOT, "sun-memory.js"), "utf8");
  const evidenceSource = fs.readFileSync(path.join(ROOT, "sun-evidence.js"), "utf8");
  const responseSource = fs.readFileSync(path.join(ROOT, "sun-response.js"), "utf8");
  const reasoningSource = fs.readFileSync(path.join(ROOT, "sun-reasoning.js"), "utf8");
  const codeSource = fs.readFileSync(path.join(ROOT, "sun-code.js"), "utf8");
  const deliberationSource = fs.readFileSync(path.join(ROOT, "sun-deliberation.js"), "utf8");
  const phraseCorpusSource = fs.readFileSync(path.join(ROOT, "sun-language-corpus.js"), "utf8");
  const window = { localStorage };
  const sandbox = { window, self: window, localStorage, fetch: localFetch, URL, TextDecoder };
  vm.runInNewContext(understandingSource, sandbox, {
    filename: "sun-understanding.js",
    timeout: 10000
  });
  vm.runInNewContext(languageSource, sandbox, { filename: "sun-language.js", timeout: 10000 });
  vm.runInNewContext(generatorSource, sandbox, { filename: "sun-generator.js", timeout: 10000 });
  vm.runInNewContext(learningSource, sandbox, { filename: "sun-learning.js", timeout: 10000 });
  vm.runInNewContext(memorySource, sandbox, { filename: "sun-memory.js", timeout: 10000 });
  vm.runInNewContext(evidenceSource, sandbox, { filename: "sun-evidence.js", timeout: 10000 });
  vm.runInNewContext(responseSource, sandbox, { filename: "sun-response.js", timeout: 10000 });
  vm.runInNewContext(reasoningSource, sandbox, { filename: "sun-reasoning.js", timeout: 10000 });
  vm.runInNewContext(codeSource, sandbox, { filename: "sun-code.js", timeout: 10000 });
  vm.runInNewContext(deliberationSource, sandbox, { filename: "sun-deliberation.js", timeout: 10000 });
  vm.runInNewContext(phraseCorpusSource, sandbox, { filename: "sun-language-corpus.js", timeout: 10000 });
  vm.runInNewContext(source, sandbox, {
    filename: "sun-brain.js",
    timeout: 10000
  });
  return window.SunBrain;
}

let brain;

before(async () => {
  brain = createBrain();
  await brain.ready();
});

const QA_CASES = [
  {
    question: "c est quoi l intelligence artificielle",
    sources: ["courses/ia/lesson-01.md"],
    required: ["techniques informatiques", "reconnaître une image"]
  },
  {
    question: "explique le machine learning",
    sources: ["courses/ia/lesson-03.md", "courses/ia/lesson-01.md", "courses/ia/lesson-05.md"],
    required: ["apprentissage automatique", "exemples"]
  },
  {
    question: "comment preparer les donnees pour une ia",
    sources: ["courses/ia/lesson-02.md", "courses/ia/lesson-05.md"],
    required: ["jeu de données", "qualité des données", "nettoyer et transformer"]
  },
  {
    question: "comment fonctionne un reseau de neurones",
    sources: ["courses/ia/lesson-01.md", "courses/ia/lesson-03.md", "courses/ia/lesson-06.md"],
    required: ["réseaux de neurones", "couches de calcul"]
  },
  {
    question: "c est quoi une condition en python",
    sources: ["courses/python/lesson-05.md"],
    required: ["condition", "if"]
  },
  {
    question: "comment utiliser les boucles for et while",
    sources: ["courses/python/lesson-06.md"],
    required: ["while", "for"]
  },
  {
    question: "comment creer une liste python",
    sources: ["courses/python/lesson-07.md"],
    required: ["liste", "crochets"]
  },
  {
    question: "comment creer un bot discord",
    sources: [
      "courses/discord/lesson-01.md",
      "courses/discord/lesson-02.md",
      "courses/discord/lesson-03.md",
      "courses/discord/lesson-09.md"
    ],
    required: ["bot", "discord"]
  },
  {
    question: "comment securiser le token d un bot",
    sources: ["courses/discord/lesson-01.md", "courses/discord/lesson-02.md", "courses/discord/lesson-03.md"],
    required: ["secret", "token"]
  },
  {
    question: "quelle est la difference entre html css javascript",
    sources: [
      "courses/web/lesson-01.md",
      "courses/web/lesson-02.md",
      "courses/web/lesson-03.md",
      "courses/web/lesson-05.md"
    ],
    required: ["html", "css", "javascript"]
  },
  {
    question: "comment faire une page web responsive",
    sources: [
      "courses/web/lesson-01.md",
      "courses/web/lesson-03.md",
      "courses/web/lesson-04.md"
    ],
    required: ["responsive", "écrans", "meta viewport"]
  },
  {
    question: "comment entrainer un modele simple avec le plus proche centroide",
    sources: ["courses/ia/lesson-05.md", "courses/ia/lesson-03.md"],
    required: ["plus proche centroïde", "entraîner", "inférence"]
  },
  {
    question: "comment fonctionne un perceptron avec poids biais et activation",
    sources: ["courses/ia/lesson-06.md"],
    required: ["perceptron", "poids", "biais"]
  },
  {
    question: "comment créer une fonction python avec def et return",
    sources: ["courses/python/lesson-08.md", "courses/python/lesson-11.md", "courses/python/lesson-12.md"],
    required: ["fonction", "def", "return"]
  },
  {
    question: "comment utiliser un dictionnaire python avec des clés et valeurs",
    sources: ["courses/python/lesson-09.md"],
    required: ["dictionnaire", "clé", "valeur"]
  },
  {
    question: "comment vérifier les rôles et permissions dans un bot discord",
    sources: ["courses/discord/lesson-05.md"],
    required: ["permissions", "rôle", "moindre privilège"]
  },
  {
    question: "comment tester et gérer les erreurs d'un bot discord",
    sources: ["courses/discord/lesson-06.md", "courses/discord/lesson-05.md"],
    required: ["erreurs", "unittest", "journal"]
  },
  {
    question: "comment utiliser javascript et addEventListener pour un clic",
    sources: ["courses/web/lesson-05.md", "courses/web/lesson-01.md", "courses/web/lesson-07.md", "courses/web/lesson-08.md"],
    required: ["javascript", "événement", "addEventListener"]
  },
  {
    question: "comment utiliser fetch async await pour lire une api json",
    sources: ["courses/web/lesson-06.md"],
    required: ["fetch", "async", "json"]
  },
];

test("Sun Brain charge tous les documents pédagogiques prévus", () => {
  const status = brain.status();
  assert.equal(status.documents, DOCUMENTS.length + 1);
  assert.equal(status.total, DOCUMENTS.length + 1);
  assert.equal(status.failed, 0);
  assert.ok(status.sections >= 250, "Le découpage des cours doit produire suffisamment de passages.");
});

test("Sun Brain reconnaît les salutations et les abréviations françaises", async () => {
  assert.equal(brain.classifyIntent("bonjour").intent, "greeting");
  assert.equal(brain.classifyIntent("yo").intent, "greeting");
  assert.equal(brain.classifyIntent("cv").intent, "how");
  assert.equal(brain.classifyIntent("ccmt c ets quoi ton nom").intent, "name");
  assert.match(await brain.reply("yo"), /Salut/i);
  assert.match(await brain.reply("cv"), /Ça va bien/i);
});

test("Sun Brain sait demander puis retenir un prénom dans le navigateur", async () => {
  const firstQuestion = "comment tu t appelles";
  const firstAnswer = await brain.reply(firstQuestion, []);
  assert.match(firstAnswer, /Je m’appelle Sun IA/);

  const secondAnswer = await brain.reply("Archange", [
    { role: "user", content: firstQuestion },
    { role: "assistant", content: firstAnswer },
    { role: "user", content: "Archange" }
  ]);
  assert.match(secondAnswer, /Enchanté, Archange/);
  assert.match(await brain.reply("salut"), /Archange/);
});

for (const item of QA_CASES) {
  test("Réponse documentaire : " + item.question, async () => {
    const result = brain.searchDocuments(item.question);
    assert.ok(result && result.best, "Une section pertinente doit être retrouvée.");
    assert.ok(
      item.sources.includes(result.best.section.path),
      "La source principale doit appartenir au parcours attendu. Source reçue : " + result.best.section.path
    );

    const answer = await brain.reply(item.question, []);
    const sourceMatches = Array.from(answer.matchAll(/Sources? : ([^\s\n]+)/g)).map(match => match[1]);
    assert.ok(sourceMatches.length > 0, "La réponse doit citer son fichier source.");
    sourceMatches.forEach(source => {
      assert.ok(item.sources.includes(source), "Source secondaire hors sujet : " + source);
    });

    const normalizedAnswer = answer.toLowerCase();
    item.required.forEach(term => {
      assert.ok(normalizedAnswer.includes(term.toLowerCase()), "La réponse ne contient pas le point attendu : " + term);
    });
  });
}

test("Une question absente des cours ne déclenche pas de réponse inventée", async () => {
  const question = "explique les volcans de mars et leur température exacte";
  assert.equal(brain.searchDocuments(question), null);
  const answer = await brain.reply(question, []);
  assert.match(answer, /pas trouvé de passage suffisamment fiable/i);
});

test("Sun Brain conserve le contexte pour une demande de précision", async () => {
  const history = [
    { role: "user", content: "c est quoi une condition python" },
    { role: "assistant", content: "Une condition permet de choisir." },
    { role: "user", content: "donne un exemple" }
  ];
  const answer = await brain.reply("donne un exemple", history);
  assert.match(answer, /if/i);
  assert.match(answer, /Source : courses\/python\/lesson-05\.md/);
});

test("Les documents sont lus localement et les poids du réseau sont réutilisés", () => {
  assert.equal(requestedPaths.length, DOCUMENTS.length + 2);
  assert.ok(requestedPaths.every(request => request.startsWith("./")));
  assert.ok(requestedPaths.includes("./knowledge/catalog.json"));
  assert.ok(requestedPaths.includes("./knowledge/imported/test-approved.md"));
  for (const rejectedPath of [
    "./knowledge/imported/test-placeholder-license.md",
    "./knowledge/imported/test-reserved-source.md",
    "./knowledge/imported/test-invalid-date.md",
    "./knowledge/imported/test-failed-extraction.md"
  ]) {
    assert.ok(!requestedPaths.includes(rejectedPath), "Un import incomplet ou non vérifiable ne doit pas être chargé : " + rejectedPath);
  }
  assert.ok(!requestedPaths.includes("./knowledge/imported/discussion-global-v0.0.2.md"),
    "Un ancien corpus conversationnel sans provenance documentaire complète ne doit pas être chargé.");
  assert.ok(!requestedPaths.includes("./knowledge/imported/test-pending.md"));
  assert.ok(!requestedPaths.includes("./../private.md"));
  const writesBeforeReload = storageWrites;
  const secondBrain = createBrain();
  assert.ok(secondBrain);
  assert.equal(storageWrites, writesBeforeReload, "Le modèle neuronal déjà sauvegardé doit être rechargé sans nouvel entraînement.");
});


test("Une question de définition commence par la définition du concept", async () => {
  const answer = await brain.reply("c est quoi une condition en python", []);
  assert.match(answer, /Voici l'idée essentielle/);
  assert.match(answer, /Une condition est une question à laquelle Python répond par vrai ou faux/);
  assert.doesNotMatch(answer, /and signifie « et »/);
});

test("Une réponse de comparaison distingue HTML, CSS et JavaScript", async () => {
  const answer = await brain.reply("quelle est la difference entre html css javascript", []);
  assert.match(answer, /HTML organise le contenu/);
  assert.match(answer, /CSS règle son apparence/);
  assert.match(answer, /JavaScript ajoute les interactions/);
});

test("Un exemple de code est présenté avant son explication", async () => {
  const answer = await brain.reply("donne un exemple de boucle while python", []);
  const codeLabel = answer.indexOf("Exemple en Python");
  const whileLine = answer.indexOf("while compteur <= 5");
  const explanation = answer.indexOf("Explication :");
  assert.ok(codeLabel >= 0, "La réponse doit annoncer l'exemple.");
  assert.ok(whileLine > codeLabel, "Le code doit apparaître après son titre.");
  assert.ok(explanation > whileLine, "L'explication doit suivre le code.");
  assert.match(answer, /Source : courses\/python\/lesson-06\.md/);
});

test("Les procédures restent centrées sur les étapes utiles", async () => {
  const answer = await brain.reply("comment creer une liste python", []);
  assert.match(answer, /Comprendre et créer une liste/);
  assert.doesNotMatch(answer, /start=1/);
  assert.doesNotMatch(answer, /mini-projet/i);
});


test("Sun Brain indexe les cinq nouvelles fiches documentaires locales", () => {
  const cases = [
    ["environnements virtuels venv", "knowledge/python-practice.md"],
    ["classification precision rappel f1", "knowledge/ia-foundations.md"],
    ["formulaires accessibles clavier etiquette", "knowledge/web-practices.md"],
    ["intents gateway evenements", "knowledge/discord-development.md"],
    ["validation injection xss", "knowledge/security-and-privacy.md"]
  ];

  cases.forEach(([question, expectedPath]) => {
    const result = brain.searchDocuments(question);
    assert.ok(result && result.best, "Une fiche doit être retrouvée pour : " + question);
    assert.equal(result.best.section.path, expectedPath);
    assert.ok(result.best.section.body.length > 35);
  });
});


test("Sun Brain reconnaît un sujet dans un document PDF importé et approuvé", () => {
  const topic = brain.recognizeTopic("comment ouvrir un pdf extraire le texte organiser les chapitres et indexer hors connexion");
  assert.ok(topic, "Le moteur doit reconnaître le sujet du document importé.");
  assert.equal(topic.source, "knowledge/imported/test-approved.md",
    "Le sujet doit provenir du document synthétique de test avec provenance complète.");
  assert.match(topic.heading, /Documents PDF et lecture|Extraction et organisation des chapitres/i);
});

test("Les documents sans provenance complète, non approuvés ou aux chemins non sûrs sont ignorés", () => {
  assert.ok(!requestedPaths.includes("./knowledge/imported/discussion-global-v0.0.2.md"));
  assert.ok(!requestedPaths.includes("./knowledge/imported/test-pending.md"));
  assert.ok(!requestedPaths.includes("./../private.md"));
  assert.equal(typeof brain.recognizeTopic, "function");
});


test("Les huit nouvelles leçons sont bien indexées par Sun Brain", () => {
  const cases = [
    ["plus proche centroïde modèle machine learning", "courses/ia/lesson-05.md"],
    ["neurone artificiel perceptron poids biais", "courses/ia/lesson-06.md"],
    ["fonction def paramètres return", "courses/python/lesson-08.md"],
    ["dictionnaire clé valeur get", "courses/python/lesson-09.md"],
    ["permissions rôles moindre privilège", "courses/discord/lesson-05.md"],
    ["cooldown unittest journaux erreurs", "courses/discord/lesson-06.md"],
    ["javascript DOM événements addEventListener", "courses/web/lesson-05.md"],
    ["fetch async await api json", "courses/web/lesson-06.md"]
  ];
  cases.forEach(([question, source]) => {
    const result = brain.searchDocuments(question);
    assert.ok(result && result.best, "Leçon introuvable : " + source);
    assert.equal(result.best.section.path, source);
  });
});

test("Le réseau neuronal v3 reconnaît les catégories de sujets en plus des intentions sociales", () => {
  const info = brain.modelInfo;
  assert.equal(info.version, "0.1.0");
  assert.equal(info.responseGeneration, "semantic-plan-and-source-grounded-writing");
  assert.equal(info.responseTokenizer, "french-word-and-punctuation-tokenizer");
  assert.equal(info.reasoningPlanner, "question-decomposition-evidence-grouping-contradiction-check");
  assert.equal(info.hiddenNeurons, 24);
  assert.equal(info.topicClasses, 13);
  assert.ok(info.trainingExamples >= 220, "Le modèle doit disposer d'un jeu d'entraînement élargi.");
  assert.ok(info.inputFeatures > 100, "Les mots, préfixes, suffixes et trigrammes doivent enrichir les entrées.");
  assert.equal(brain.classifyIntent("bonjour sun").intent, "greeting");
  assert.equal(brain.classifyIntent("bonjour sun").kind, "conversation");
});

test("L'analyse sémantique n'attribue une source qu'aux domaines réellement documentés", () => {
  const cases = [
    ["je veux programmer une boucle python avec for et while", "python", "procedure"],
    ["explique le perceptron et le biais d un neurone artificiel", "ia", "explanation"],
    ["comment sécuriser le token de mon bot discord", "discord", "procedure"],
    ["quelle différence entre html css et javascript", "web", "comparison"],
    ["comment ouvrir un pdf et extraire ses chapitres", "documents", "procedure"]
  ];
  const allowedSources = {
    python: ["courses/python/", "knowledge/python-practice.md"],
    ia: ["courses/ia/", "knowledge/ia-foundations.md"],
    discord: ["courses/discord/", "knowledge/discord-development.md"],
    web: ["courses/web/", "knowledge/web-practices.md"],
    documents: ["knowledge/imported/", "knowledge/pdfs/"]
  };
  cases.forEach(([question, expectedSubject, expectedType]) => {
    const analysis = brain.analyzeQuestion(question);
    assert.equal(analysis.subjectId, expectedSubject, "Sujet mal identifié pour : " + question);
    assert.equal(analysis.questionType, expectedType, "Type de demande incorrect pour : " + question);
    assert.ok(analysis.confidence > 0 && analysis.confidence <= 0.99);
    assert.ok(analysis.source, "L'analyse doit s'appuyer sur un document.");
    assert.ok(allowedSources[expectedSubject].some(prefix =>
      analysis.source === prefix || analysis.source.startsWith(prefix)
    ), "La source doit correspondre au sujet " + expectedSubject + " : " + analysis.source);
  });
});

test("Le classificateur peut reconnaître un sujet sans prétendre disposer d'une source documentaire", () => {
  const cases = [
    ["comment planifier mes devoirs et organiser mes révisions scolaires", "topic_school"],
    ["comment calculer et simplifier des fractions mathématiques", "topic_math"],
    ["comment mener une expérience scientifique et tester une hypothèse", "topic_science"],
    ["explique la chronologie d un événement historique", "topic_culture"],
    ["comment traduire une phrase et apprendre du vocabulaire anglais", "topic_language"],
    ["comment rédiger un paragraphe clair et corriger le texte", "topic_writing"],
    ["comment dépanner mon téléphone android", "topic_daily"],
    ["je voudrais discuter librement d un sujet et échanger", "topic_general"]
  ];
  cases.forEach(([question, expectedIntent]) => {
    assert.equal(brain.classifyIntent(question).intent, expectedIntent);
  });
});

test("L'analyse ne transforme pas un sujet absent du corpus en connaissance prétendument reconnue", () => {
  const analysis = brain.analyzeQuestion("quelle est la température exacte des volcans sur mars");
  assert.equal(analysis.subjectId, null);
  assert.equal(analysis.source, null);
  assert.equal(analysis.confidence, 0);
});

test("Le classificateur neuronal distingue les formulations hors jeu d'entraînement dans les treize familles", () => {
  const cases = [
    ["comment écrire une fonction python avec def et return", "topic_python"],
    ["comment entraîner un réseau de neurones artificiels avec des données", "topic_ia"],
    ["comment programmer un bot discord et protéger son token", "topic_discord"],
    ["comment construire un site responsive en html css et javascript", "topic_web"],
    ["comment extraire le texte d un pdf et indexer son contenu", "topic_documents"],
    ["comment planifier mes devoirs et organiser mes révisions scolaires", "topic_school"],
    ["comment calculer et simplifier des fractions mathématiques", "topic_math"],
    ["comment mener une expérience scientifique et tester une hypothèse", "topic_science"],
    ["explique la chronologie d un événement historique", "topic_culture"],
    ["comment traduire une phrase et apprendre du vocabulaire anglais", "topic_language"],
    ["comment rédiger un paragraphe clair et corriger le texte", "topic_writing"],
    ["comment dépanner mon téléphone android", "topic_daily"],
    ["je voudrais discuter librement d un sujet et échanger", "topic_general"]
  ];
  cases.forEach(([question, expected]) => {
    const prediction = brain.classifyIntent(question);
    assert.equal(prediction.intent, expected,
      "Le réseau doit classer ce sujet : " + question + " ; reçu " + prediction.intent +
      " (" + prediction.confidence.toFixed(3) + ")");
    assert.equal(prediction.kind, "topic");
  });
});

test("La calibration réduit la confiance brute et expose les preuves lexicales", () => {
  const prediction = brain.classifyIntent("comment écrire une fonction python avec def et return");
  assert.equal(prediction.accepted, true);
  assert.ok(prediction.confidence > 0 && prediction.confidence <= prediction.rawConfidence);
  assert.ok(prediction.evidenceCoverage >= 0.2);
  assert.ok(prediction.margin >= 0);
  assert.equal(typeof prediction.candidateIntent, "string");
});

test("Le classificateur rejette les entrées sans tokens connus plutôt que d'inventer une intention", () => {
  const prediction = brain.classifyIntent("xqzv blorf quentaz");
  assert.equal(prediction.accepted, false);
  assert.equal(prediction.intent, null);
  assert.equal(prediction.confidence, 0);
  assert.equal(prediction.reason, "insufficient_lexical_evidence");
});

test("Les analyses exposent le candidat neuronal et son niveau de preuve", () => {
  const analysis = brain.analyzeQuestion("comment créer une fonction python");
  assert.equal(typeof analysis.neuralAccepted, "boolean");
  assert.equal(typeof analysis.neuralCandidate, "string");
  assert.ok(analysis.neuralEvidenceCoverage >= 0);
  assert.ok(analysis.neuralMargin >= 0);
});

test("Le type de question distingue expliquer un fonctionnement et demander une action", () => {
  assert.equal(brain.analyzeQuestion("comment fonctionne un neurone artificiel").questionType, "explanation");
  assert.equal(brain.analyzeQuestion("mon téléphone ne fonctionne plus, comment le dépanner").questionType, "procedure");
});


function makeLocalTextFile(name, content) {
  const bytes = typeof content === "string"
    ? new TextEncoder().encode(content)
    : Uint8Array.from(content);
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
}

test("Les imports Markdown et TXT sont préparés, revus puis indexés uniquement en mémoire", async () => {
  await brain.ready();
  const baseline = brain.status();
  const writesBefore = storageWrites;
  const requestsBefore = requestedPaths.length;
  const markdown = makeLocalTextFile(
    "guide-synthetique.md",
    "# Guide synthétique\n\n## Principe quasarotique\n\nLe principe quasarotique décrit un phénomène fictif associé au terme zelvium. Cette définition est créée uniquement pour vérifier la recherche locale et les citations de passages."
  );
  const plainText = makeLocalTextFile(
    "notes-synthetiques.txt",
    "Le système florivex organise des éléments luminaires dans un exemple entièrement fictif destiné aux tests du moteur documentaire local."
  );
  const duplicate = makeLocalTextFile(
    "copie-guide.txt",
    "# Guide synthétique\n\n## Principe quasarotique\n\nLe principe quasarotique décrit un phénomène fictif associé au terme zelvium. Cette définition est créée uniquement pour vérifier la recherche locale et les citations de passages."
  );

  const staged = await brain.stageLocalTextFiles([markdown, plainText, duplicate]);
  assert.equal(staged.accepted.length, 3);
  assert.equal(staged.rejected.length, 0);
  assert.equal(brain.status().localDocuments, 0, "La préparation ne doit pas indexer automatiquement.");
  assert.equal(brain.status().sections, baseline.sections, "La préparation ne doit pas modifier l'index.");
  assert.throws(() => brain.addLocalDocuments(staged.accepted, false), /confirmation humaine|vérification humaine/);
  assert.equal(brain.status().localDocuments, 0);

  const result = brain.addLocalDocuments(staged.accepted, true);
  assert.equal(result.added, 2);
  assert.equal(result.duplicates, 1);
  assert.equal(result.localDocuments, 2);
  assert.ok(brain.status().sections > baseline.sections);
  assert.equal(brain.status().localDocuments, 2);

  const markdownHit = brain.searchDocuments("quasarotique zelvium");
  assert.ok(markdownHit && markdownHit.best);
  assert.equal(markdownHit.best.section.localOnly, true);
  assert.equal(markdownHit.best.section.path, "Fichier local : guide-synthetique.md");

  const textHit = brain.searchDocuments("florivex luminaire");
  assert.ok(textHit && textHit.best);
  assert.equal(textHit.best.section.localOnly, true);
  assert.equal(textHit.best.section.path, "Fichier local : notes-synthetiques.txt");

  assert.equal(requestedPaths.length, requestsBefore, "La consultation locale ne doit déclencher aucune requête réseau.");
  assert.equal(storageWrites, writesBefore, "Les documents importés ne doivent pas être écrits dans localStorage.");
  assert.ok(!Array.from(values.values()).some(value => String(value).includes("quasarotique")));

  const cleared = brain.clearLocalDocuments();
  assert.equal(cleared.localDocuments, 0);
  assert.equal(cleared.sections, baseline.sections);
  assert.equal(brain.searchDocuments("quasarotique zelvium"), null);
});

test("L’import local refuse les fichiers vides, binaires, mal encodés et sensibles", async () => {
  const invalidFiles = [
    makeLocalTextFile("vide.txt", ""),
    makeLocalTextFile("binaire.txt", [0, 65, 66, 67]),
    makeLocalTextFile("encodage.md", [0xff, 0xfe, 0xfd]),
    makeLocalTextFile("contact.txt", "Contact de démonstration : demo@example.test. Ce contenu fictif dépasse largement la longueur minimale attendue."),
    makeLocalTextFile("secret.md", "Jeton fictif : sk-ABCDEFGHIJKLMNOPQRSTUVWXYZ123456. Exemple synthétique réservé au test.")
  ];
  const staged = await brain.stageLocalTextFiles(invalidFiles);
  assert.equal(staged.accepted.length, 0);
  assert.equal(staged.rejected.length, invalidFiles.length);
  assert.match(staged.rejected[0].reason, /vide/i);
  assert.match(staged.rejected[1].reason, /binaire/i);
  assert.match(staged.rejected[2].reason, /UTF-8/i);
  assert.match(staged.rejected[3].reason, /e-mail/i);
  assert.match(staged.rejected[4].reason, /secret/i);

  const transcript = await brain.stageLocalTextFiles([
    makeLocalTextFile("transcription.txt", "User: question synthétique sans donnée personnelle.\nAssistant: réponse fictive pour le test de refus.")
  ]);
  assert.equal(transcript.accepted.length, 0);
  assert.match(transcript.rejected[0].reason, /conversation|historique/i);

  const unsupported = await brain.stageLocalTextFiles([
    makeLocalTextFile("document.pdf", "Un fichier PDF ne doit pas être accepté par cet import texte.")
  ]);
  assert.equal(unsupported.accepted.length, 0);
  assert.match(unsupported.rejected[0].reason, /Markdown|TXT/);
});

test("L’import local applique une limite de taille avant de lire le fichier", async () => {
  let readAttempted = false;
  const oversized = {
    name: "volumineux.md",
    size: 512 * 1024 + 1,
    arrayBuffer: async () => {
      readAttempted = true;
      throw new Error("Le contenu ne doit pas être lu.");
    }
  };
  const staged = await brain.stageLocalTextFiles([oversized]);
  assert.equal(staged.accepted.length, 0);
  assert.match(staged.rejected[0].reason, /512 Kio/);
  assert.equal(readAttempted, false);
});


test("Le moteur linguistique normalise les formulations françaises et les variantes courantes", () => {
  const analysis = brain.analyzeQuestion("Explique-moi les réseaux de neurones, s'il te plaît.");
  assert.ok(analysis.linguisticAnalysis);
  assert.equal(analysis.linguisticAnalysis.version, "1.5.0");
  assert.ok(analysis.linguisticAnalysis.normalized.includes("reseaux de neurones"));
  assert.ok(analysis.linguisticAnalysis.conceptIds.includes("neural-network"));
  const definition = brain.analyzeQuestion("c est quoi une condition en python");
  assert.equal(definition.linguisticAnalysis.questionType, "definition");
});

test("Le moteur linguistique détecte une négation sans la transformer en intention positive", () => {
  const analysis = brain.analyzeQuestion("Je ne veux pas créer une IA sans API.");
  assert.equal(analysis.linguisticAnalysis.hasNegation, true);
  assert.equal(analysis.linguisticAnalysis.questionType, "unknown");
  assert.ok(analysis.linguisticAnalysis.negations.includes("pas"));
  assert.ok(analysis.linguisticAnalysis.conceptIds.includes("ai"));
});

test("Le graphe sémantique relie correctement un neurone à un réseau de neurones", () => {
  const analysis = brain.analyzeQuestion("Pourquoi le neurone fait partie du réseau de neurones ?");
  assert.equal(analysis.questionType, "explanation");
  assert.ok(analysis.linguisticAnalysis.conceptIds.includes("neuron"));
  assert.ok(analysis.linguisticAnalysis.conceptIds.includes("neural-network"));
  assert.ok(analysis.linguisticAnalysis.relations.some(item =>
    item.from === "neuron" && item.to === "neural-network" && item.type === "part_of"
  ));
});

test("Le graphe enrichi identifie les paramètres d'un neurone", () => {
  const analysis = brain.analyzeQuestion("Les poids et le biais sont des paramètres du neurone artificiel.");
  const ids = analysis.linguisticAnalysis.conceptIds;
  assert.ok(ids.includes("weight"));
  assert.ok(ids.includes("bias"));
  assert.ok(ids.includes("neuron"));
  assert.ok(analysis.linguisticAnalysis.relations.some(edge =>
    edge.from === "weight" && edge.to === "neuron" && edge.type === "parameter_of"
  ));
  assert.ok(analysis.linguisticAnalysis.relations.some(edge =>
    edge.from === "bias" && edge.to === "neuron" && edge.type === "parameter_of"
  ));
});

test("Le graphe relie les technologies web par des relations explicites sans inventer de relation textuelle", () => {
  const related = brain.analyzeQuestion("Le CSS modifie l'apparence d'un élément HTML.");
  assert.ok(related.linguisticAnalysis.relations.some(edge =>
    edge.from === "css" && edge.to === "html-element" && edge.type === "styles"
  ));
  const unrelated = brain.analyzeQuestion("Parle-moi de Python et de Discord.");
  assert.equal(unrelated.linguisticAnalysis.relations.some(edge =>
    edge.source === "text_pattern"
  ), false);
});

test("Le moteur expose les chemins entre concepts reliés indirectement", () => {
  const analysis = brain.analyzeQuestion("Explique la relation entre HTML et CSS.");
  const connections = analysis.linguisticAnalysis.conceptConnections || [];
  assert.ok(connections.some(connection =>
    ((connection.from === "html" && connection.to === "css") ||
     (connection.from === "css" && connection.to === "html")) &&
    connection.length === 2 && connection.path.length === 2
  ));
});

test("Le moteur distingue une relation exprimée dans le texte d'une simple cooccurrence", () => {
  const analysis = brain.analyzeQuestion("Le neurone fait partie du réseau de neurones.");
  assert.ok(analysis.linguisticAnalysis.relations.some(edge =>
    edge.from === "neuron" && edge.to === "neural-network" && edge.type === "part_of"
  ));
  const unrelated = brain.analyzeQuestion("Je connais HTML et Python.");
  assert.equal(unrelated.linguisticAnalysis.relations.some(edge =>
    edge.source === "text_pattern"
  ), false);
});

test("Le moteur linguistique distingue les comparaisons et les demandes de suivi", () => {
  const comparison = brain.analyzeQuestion("Quelle est la différence entre HTML et CSS ?");
  assert.equal(comparison.questionType, "comparison");
  assert.ok(comparison.linguisticAnalysis.conceptIds.includes("html"));
  assert.ok(comparison.linguisticAnalysis.conceptIds.includes("css"));
  const followUp = brain.analyzeQuestion("Donne un exemple.");
  assert.equal(followUp.linguisticAnalysis.needsContext, true);
});

test("Le moteur linguistique n'invente pas de concept pour une question inconnue", () => {
  const analysis = brain.analyzeQuestion("Raconte-moi la couleur exacte d'une météorite imaginaire.");
  assert.deepEqual(Array.from(analysis.linguisticAnalysis.conceptIds), []);
  assert.equal(analysis.linguisticAnalysis.primarySubject, null);
});

test("La mémoire de contexte borne l’historique, expire les anciens tours et résout les suivis", () => {
  let clock = 1000000;
  const manager = brain.createContextManager({ now: () => clock, ttlMs: 60000, maxTurns: 4 });
  const history = [
    { role: "user", content: "Explique les boucles Python", createdAt: clock - 1000 },
    { role: "assistant", content: "Une boucle répète des instructions.", createdAt: clock - 900 },
    { role: "user", content: "Donne un exemple", createdAt: clock - 800 }
  ];
  const context = manager.resolve("et avec while ?", history);
  assert.equal(context.used, true);
  assert.match(context.query, /boucles Python.*while/i);
  clock += 120000;
  const expired = manager.resolve("et avec while ?", history);
  assert.equal(expired.used, false);
  assert.equal(expired.history.length, 0);
});

test("Le classement des preuves écarte les doublons et conserve la provenance", () => {
  const ranked = brain.rankEvidence("boucle while python", [
    { sentence: "Une boucle while répète des instructions tant que la condition est vraie.", score: 8, section: { path: "courses/python/lesson-06.md", heading: "Boucle while" } },
    { sentence: "Une boucle while répète des instructions tant que la condition est vraie.", score: 7, section: { path: "courses/python/lesson-06.md", heading: "Boucle while" } },
    { sentence: "Les fonctions organisent le code en blocs réutilisables.", score: 3, section: { path: "courses/python/lesson-08.md", heading: "Fonctions" } }
  ]);
  assert.equal(ranked.selected.length, 1);
  assert.equal(ranked.selected[0].provenance, "courses/python/lesson-06.md");
  assert.ok(ranked.diagnostics.candidates === 3);
});

test("Le générateur autonome refuse les preuves absentes et cite les preuves sélectionnées", () => {
  const empty = brain.generateFromEvidence("question inconnue", "explanation", []);
  assert.equal(empty.accepted, false);
  const generated = brain.generateFromEvidence("boucle while", "explanation", [
    { sentence: "Une boucle while répète des instructions.", section: { path: "courses/python/lesson-06.md" } }
  ]);
  assert.equal(generated.accepted, true);
  assert.match(generated.answer, /boucle while répète/);
  assert.match(generated.answer, /courses\/python\/lesson-06\.md/);
});


test("Sun indexe le corpus français et reconnaît les demandes mathématiques", () => {
  const result = brain.searchDocuments("comment calculer un pourcentage");
  assert.ok(result && result.best, "Le corpus mathématique doit fournir une preuve.");
  assert.equal(result.best.section.path, "knowledge/french-math-foundations.md");
  assert.equal(brain.recognizeTopic("comment calculer un pourcentage").subjectId, "math");
  assert.equal(brain.recognizeTopic("explique la grammaire française").subjectId, "language");
});


test("Sun comprend les commandes françaises explicites pour mémoriser et oublier", async () => {
  const saved = await brain.reply("Mémorise que je préfère les explications en français.");
  assert.match(saved, /enregistré/i);
  assert.equal(brain.listContextMemories().length, 1);

  const recalled = await brain.reply("Quelles notes as-tu mémorisées ?");
  assert.match(recalled, /je préfère les explications en français/i);

  const forgotten = await brain.reply("Oublie la note je préfère les explications en français.");
  assert.match(forgotten, /oublié/i);
  assert.equal(brain.listContextMemories().length, 0);

  const sensitive = await brain.reply("Mémorise que mon mot de passe est exemple123.");
  assert.match(sensitive, /n’enregistre pas/i);
  assert.equal(brain.listContextMemories().length, 0);
});


test("SUN Brain 0.1.0 rédige une synthèse autonome via son API publique", () => {
  const generated = brain.generateFromEvidence("fraction dénominateur", "definition", [
    {
      sentence: "Une fraction représente un quotient entre deux nombres avec un dénominateur non nul.",
      section: { path: "knowledge/french-math-foundations.md" },
      score: 8
    },
    {
      sentence: "Le dénominateur indique en combien de parts égales l'unité est partagée.",
      section: { path: "knowledge/french-math-foundations.md" },
      score: 6
    }
  ]);
  assert.equal(generated.accepted, true);
  assert.equal(generated.generation, "structured-synthesis-v3");
  assert.equal(generated.method, "semantic-plan-and-source-grounded-writing");
  assert.ok(generated.reasoning.steps.length >= 4);
  assert.match(generated.answer, /Voici l'idée essentielle/);
  assert.match(generated.answer, /Voici l'idée essentielle/);
  assert.ok(generated.answer.includes("Source : knowledge/french-math-foundations.md"));
});


test("SUN utilise le moteur de raisonnement pour les calculs et conserve le repli documentaire", async () => {
  const calculation = await brain.reply("Combien font 12 fois 8 ?");
  assert.match(calculation, /96/);
  assert.match(calculation, /Vérification/);
  const documentary = await brain.reply("c est quoi une condition en python");
  assert.match(documentary, /condition/i);
});


test("SUN expose le corpus de formulations dans ses diagnostics et sa recherche", () => {
  const status = brain.status();
  assert.ok(status.phraseCorpus);
  assert.ok(status.phraseCorpus.phrases >= 10000);
  assert.equal(status.phraseCorpus.unique, status.phraseCorpus.phrases);

  const analysis = brain.analyzeQuestion("C'est quoi une fonction Python ?");
  assert.equal(analysis.phraseCorpusMatch.label, "topic_python");
  assert.equal(analysis.phraseCorpusMatch.accepted, true);

  const corrected = brain.classifyIntent(
    "J'aimerais que tu m'expliques les boucles en utilisant des mots très simples."
  );
  assert.equal(corrected.intent, "topic_python");
  assert.equal(corrected.recognitionSource, "phrase-corpus");

  const guidedMath = brain.classifyIntent("Peux tu m'aider avec les fractions ?");
  assert.equal(guidedMath.intent, "topic_math");
  assert.equal(guidedMath.recognitionSource, "phrase-corpus");

  const result = brain.searchDocuments("Comment utiliser les boucles while en Python ?");
  assert.ok(result && result.best);
  assert.equal(result.best.section.path, "courses/python/lesson-06.md");
});


test("SUN explique les fonctions, le produit nul et les sorties Python", async () => {
  const functionAnswer = await brain.reply("f(3):7x+2-9", []);
  assert.match(functionAnswer, /f\(3\)\s*=\s*14/);
  assert.match(functionAnswer, /On remplace x par 3/);
  assert.match(functionAnswer, /Vérification/);

  const zeroAnswer = await brain.reply("Pourquoi est-il impossible de multiplier par 0 ?", []);
  assert.match(zeroAnswer, /n’est pas impossible/);
  assert.match(zeroAnswer, /a × 0 = 0/);

  const zeroProduct = await brain.reply("multiplie 3 par 0", []);
  assert.match(zeroProduct, /0/);
  assert.match(zeroProduct, /Vérification/);

  const printAnswer = await brain.reply('print("bonjour")', []);
  assert.match(printAnswer, /Sortie : bonjour/);
  assert.match(printAnswer, /print\(\)/);
});

test("Le module de code sûr et le planificateur de délibération passent leurs autotests", () => {
  const result = codeModule.selfTest();
  assert.equal(result.failed, 0, JSON.stringify(result.failures));
  assert.equal(deliberationModule.maxPasses, 3);
  const plan = deliberationModule.plan("Explique les fonctions puis les variables en Python", {
    analyze: () => ({
      subquestions: [{ text: "Explique les fonctions" }, { text: "les variables en Python" }],
      concepts: [], questionType: "explanation", conceptIds: ["function"], needsContext: false,
      isMultiPartQuestion: true
    })
  });
  assert.equal(plan.isMultiPart, true);
  assert.equal(plan.alternatives.length, 2);
});
