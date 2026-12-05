"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
const fixtures = [
  ["topic_python", "Comment déclarer une variable et parcourir une liste avec Python ?"],
  ["topic_python", "Je cherche une méthode pour écrire une fonction qui retourne un résultat en Python."],
  ["topic_python", "Pourquoi une boucle while continue-t-elle tant que son test reste vrai ?"],
  ["topic_ia", "Comment préparer un jeu de données pour entraîner un réseau neuronal ?"],
  ["topic_ia", "Explique la différence entre apprentissage automatique et deep learning."],
  ["topic_ia", "Je veux mesurer la précision d'un modèle de classification."],
  ["topic_discord", "Comment créer une commande slash pour mon bot Discord ?"],
  ["topic_discord", "Les permissions et les rôles protègent-ils un serveur Discord ?"],
  ["topic_discord", "Mon application Discord ne reçoit plus les événements Gateway."],
  ["topic_web", "Comment rendre une interface HTML et CSS adaptable aux téléphones ?"],
  ["topic_web", "Je veux gérer un clic avec JavaScript et addEventListener."],
  ["topic_web", "Quelle structure utiliser pour un formulaire accessible sur le Web ?"],
  ["topic_documents", "Comment extraire le texte d'un document PDF pour l'indexer ?"],
  ["topic_documents", "Je souhaite classer mes fichiers et retrouver un passage dans un document."],
  ["topic_documents", "Comment organiser une bibliothèque de documents consultable hors connexion ?"],
  ["topic_school", "Aide-moi à organiser mes devoirs et mon planning de révision."],
  ["topic_school", "Quelle méthode utiliser pour retenir les notions d'un cours ?"],
  ["topic_school", "Je prépare un exposé et je dois structurer mes idées."],
  ["topic_math", "Comment simplifier une fraction et vérifier le résultat ?"],
  ["topic_math", "Résous une équation du premier degré avec une inconnue."],
  ["topic_math", "Explique le calcul d'un pourcentage étape par étape."],
  ["topic_science", "Quelle différence existe entre une hypothèse et une observation scientifique ?"],
  ["topic_science", "Comment analyser les résultats d'une expérience de physique ?"],
  ["topic_science", "Explique une démarche pour étudier un phénomène naturel."],
  ["topic_culture", "Présente le contexte historique d'un événement et sa chronologie."],
  ["topic_culture", "Où se situe cette région et quels pays sont ses voisins ?"],
  ["topic_culture", "Je voudrais comprendre les personnages et le contexte d'un roman."],
  ["topic_language", "Peux-tu expliquer la conjugaison de ce verbe en français ?"],
  ["topic_language", "Donne un synonyme et un antonyme de ce terme anglais."],
  ["topic_language", "Comment améliorer la grammaire et le vocabulaire de mon texte ?"],
  ["topic_writing", "Aide-moi à construire une introduction et une conclusion cohérentes."],
  ["topic_writing", "Reformule ce paragraphe pour rendre l'argumentation plus claire."],
  ["topic_writing", "Comment organiser plusieurs arguments dans une rédaction ?"],
  ["topic_daily", "Mon téléphone Android manque de stockage, comment diagnostiquer le problème ?"],
  ["topic_daily", "Une application se ferme toute seule, quelles vérifications faire ?"],
  ["topic_daily", "Je n'arrive plus à charger une page avec mon navigateur."],
  ["topic_general", "J'aimerais discuter des avantages et des limites de cette idée."],
  ["topic_general", "Peux-tu m'aider à choisir entre plusieurs possibilités du quotidien ?"],
  ["topic_general", "Donne-moi un avis équilibré et explique ton raisonnement."]
];

function loadBrain(options) {
  const config = options || {};
  const values = new Map();
  const localStorage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const window = { localStorage };
  const sandbox = {
    window,
    localStorage,
    URL,
    TextDecoder,
    fetch: async input => {
      const request = String(input);
      const allowed = config.loadDocuments &&
        (request === "./knowledge/python-practice.md" || request === "./courses/ia/lesson-06.md");
      if (!allowed) return { ok: false, status: 404, text: async () => "" };
      const localPath = path.join(ROOT, request.slice(2));
      return {
        ok: true, status: 200,
        text: async () => fs.readFileSync(localPath, "utf8")
      };
    }
  };
  for (const [file, globalName] of [
    ["sun-understanding.js", "SunUnderstanding"],
    ["sun-memory.js", "SunMemory"],
    ["sun-evidence.js", "SunEvidence"],
    ["sun-response.js", "SunResponse"],
    ["sun-brain.js", "SunBrain"]
  ]) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    vm.runInNewContext(source, sandbox, { filename: file, timeout: 15000 });
    assert.ok(window[globalName], file + " must expose " + globalName);
  }
  return window.SunBrain;
}

test("Le classificateur fournit un benchmark indépendant et reproductible", async t => {
  const brain = loadBrain();
  await brain.ready();

  const labels = Array.from(new Set(fixtures.map(([label]) => label)));
  const confusion = new Map(labels.map(label => [label, new Map(labels.map(other => [other, 0]))]));
  let correct = 0;
  let accepted = 0;

  for (const [expected, question] of fixtures) {
    const prediction = brain.classifyIntent(question);
    assert.equal(typeof prediction.accepted, "boolean");
    if (prediction.accepted && labels.includes(prediction.intent)) {
      accepted += 1;
      confusion.get(expected).set(prediction.intent, confusion.get(expected).get(prediction.intent) + 1);
      if (prediction.intent === expected) correct += 1;
    }
  }

  const perClass = labels.map(label => {
    const truePositive = confusion.get(label).get(label);
    const falsePositive = labels.reduce((sum, actual) =>
      sum + (actual === label ? 0 : confusion.get(actual).get(label)), 0);
    const falseNegative = fixtures.filter(([expected]) => expected === label).length - truePositive;
    const precision = truePositive / Math.max(1, truePositive + falsePositive);
    const recall = truePositive / Math.max(1, truePositive + falseNegative);
    const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
    return {
      label,
      support: fixtures.filter(([expected]) => expected === label).length,
      precision: Number(precision.toFixed(3)),
      recall: Number(recall.toFixed(3)),
      f1: Number(f1.toFixed(3))
    };
  });
  const macroF1 = perClass.reduce((sum, item) => sum + item.f1, 0) / perClass.length;
  const report = {
    samples: fixtures.length,
    classes: labels.length,
    accepted,
    coverage: Number((accepted / fixtures.length).toFixed(3)),
    accuracyAmongAccepted: Number((correct / Math.max(1, accepted)).toFixed(3)),
    correct,
    macroF1: Number(macroF1.toFixed(3)),
    perClass
  };

  assert.equal(report.samples, 39);
  assert.equal(report.classes, 13);
  assert.ok(Number.isFinite(report.macroF1));
  assert.ok(report.coverage >= 0 && report.coverage <= 1);
  t.diagnostic("SUN classifier held-out baseline: " + JSON.stringify(report));

  const unknown = brain.classifyIntent("zxqv plmok qwrty asdfgh");
  assert.equal(unknown.accepted, false, "Une entrée sans preuve lexicale connue doit être rejetée.");
  assert.equal(unknown.intent, null);
});



test("Le classificateur tolère une faute de frappe appuyée par les sous-mots", async () => {
  const brain = loadBrain();
  await brain.ready();
  const prediction = brain.classifyIntent("Je veux apprendre le pythn.");
  assert.equal(prediction.accepted, true, "Une faute légère doit conserver assez de preuve lexicale.");
  assert.equal(prediction.intent, "topic_python");
  assert.ok(prediction.approximateTokenCount >= 1);
  assert.ok(prediction.exactTokenCoverage < 1);
  assert.ok(prediction.evidenceCoverage >= 0.6);
});


test("Les notes explicites orientent la recherche sans devenir des sources documentaires", async () => {
  const brain = loadBrain({ loadDocuments: true });
  await brain.ready();
  const saved = brain.rememberContext("Je développe des applications Python sur Android.", { category: "projet" });
  assert.equal(saved.saved, true);

  const result = brain.searchDocuments("Python");
  assert.ok(result && result.memoryContext.length > 0);
  assert.ok(result.memoryContext.some(item => item.id === saved.id));
  assert.ok(result.best && result.best.section && result.best.section.path);
  assert.equal(result.best.section.path.includes("memory"), false);

  const recalled = brain.manageContext("Rappelle-moi ce que je t'ai dit sur Python Android.", []);
  assert.equal(recalled.used, true);
  assert.match(recalled.query, /applications Python sur Android/);
});


test("La recherche hybride expose séparément les expansions sémantiques et les preuves lexicales", async () => {
  const brain = loadBrain({ loadDocuments: true });
  await brain.ready();
  const result = brain.searchDocuments("neurone poids biais activation");
  assert.ok(result && result.best);
  assert.ok(Array.isArray(result.semanticExpansion));
  assert.ok(result.semanticExpansion.length > 0);
  assert.ok(result.semanticMatchCount >= 0);
  assert.ok(result.best.semanticScore >= 0);
  assert.ok(result.best.coverage <= 1);
});
