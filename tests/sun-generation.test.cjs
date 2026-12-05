"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
function createStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}
function loadModules() {
  const localStorage = createStorage();
  const window = { localStorage };
  const sandbox = { window, self: window, localStorage };
  for (const file of ["sun-understanding.js", "sun-language.js", "sun-generator.js", "sun-learning.js"]) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, {
      filename: file,
      timeout: 15000
    });
  }
  return { window, localStorage };
}

test("L'analyse linguistique enrichie repère les intentions, contraintes et fautes légères", () => {
  const { window } = loadModules();
  const analysis = window.SunLanguage.analyze(
    "Comment créer une fonction en pythn sur Android, étape par étape ?"
  );
  assert.equal(analysis.version, "1.1.0");
  assert.equal(analysis.intent, "perform_action");
  assert.equal(analysis.requestedFormat, "etapes");
  assert.ok(analysis.constraints.includes("mobile"));
  assert.ok(analysis.typoCandidates.some(item => item.token === "pythn" && item.suggestion === "python"));
  assert.ok(analysis.frames.length > 0);
  assert.ok(analysis.actionWords.includes("creer"));
});

test("L'analyse reconnaît les demandes de suivi à partir de l'historique fourni", () => {
  const { window } = loadModules();
  const result = window.SunLanguage.analyze("Et avec celui-ci ?", [
    { role: "user", content: "Explique les boucles Python." },
    { role: "assistant", content: "Une boucle répète des instructions." }
  ]);
  assert.equal(result.refersToPrevious, true);
  assert.ok(result.previousTopic);
});

test("Le contexte des demandes de suivi privilégie le dernier sujet formulé par l'utilisateur", () => {
  const { window } = loadModules();
  const result = window.SunLanguage.analyze("Et avec while ?", [
    { role: "user", content: "Explique les boucles Python." },
    { role: "assistant", content: "Les volcans se forment par des processus géologiques." }
  ]);
  assert.equal(result.refersToPrevious, true);
  assert.ok(result.previousTopic);
  assert.ok(result.previousTopic.some(value => /python|boucle/i.test(value)));
});

test("Le générateur neuronal entraîne et expose un modèle prédictif local", () => {
  const { window, localStorage } = loadModules();
  const generator = window.SunGenerator.create({ storage: localStorage });
  const training = generator.train([], { epochs: 8 });
  assert.equal(training.trained, true);
  assert.ok(training.trainingSamples > 0);
  assert.ok(training.validationSamples > 0);
  const status = generator.status();
  assert.equal(status.architecture, "3-token-context-embedding-mlp");
  assert.ok(status.parameters > 1000);
  assert.equal(status.training, "local-backpropagation");
  const draft = generator.generate("Comment apprendre Python ?", { maxTokens: 24, seed: "test" });
  assert.equal(typeof draft.accepted, "boolean");
  assert.equal(draft.verified, false);
  assert.equal(typeof draft.reason, "string");
  assert.ok(draft.qualityGate.minimumMeanTokenConfidence >= 0.1);
  if (draft.accepted) {
    assert.ok(draft.confidence >= draft.qualityGate.minimumMeanTokenConfidence);
    assert.ok(draft.tokens >= draft.qualityGate.minimumWords);
  }
});

test("L'apprentissage continu exige une validation humaine et rejoue le corpus initial", () => {
  const { window, localStorage } = loadModules();
  const generator = window.SunGenerator.create({ storage: localStorage });
  const learning = window.SunLearning.create(generator, { storage: localStorage });
  const rejected = learning.teach(
    "Comment apprendre JavaScript ?",
    "JavaScript permet de créer des interactions dans une page Web.",
    false
  );
  assert.equal(rejected.saved, false);
  assert.equal(rejected.reason, "explicit-human-approval-required");
  assert.equal(learning.status().approvedExamples, 0);

  const accepted = learning.teach(
    "Comment apprendre JavaScript ?",
    "JavaScript permet de créer des interactions dans une page Web. On peut commencer par les variables, les fonctions et les événements.",
    true
  );
  assert.equal(accepted.saved, true);
  assert.equal(learning.status().approvedExamples, 1);
  assert.equal(learning.status().automaticConversationTraining, false);
  assert.equal(learning.status().replayTraining, true);
  assert.equal(accepted.training.trained, true);
  assert.equal(learning.clear().trained, true);
  assert.equal(learning.status().approvedExamples, 0);
});

test("Les exemples approuvés sont rechargés et réutilisés après une nouvelle session", () => {
  const { window, localStorage } = loadModules();
  const firstGenerator = window.SunGenerator.create({ storage: localStorage });
  const firstLearning = window.SunLearning.create(firstGenerator, { storage: localStorage });
  const taught = firstLearning.teach(
    "Comment apprendre JavaScript ?",
    "JavaScript permet de créer des interactions dans une page Web. On peut commencer par les variables, les fonctions et les événements.",
    true
  );
  assert.equal(taught.saved, true);

  const reloadedGenerator = window.SunGenerator.create({ storage: localStorage });
  const reloadedLearning = window.SunLearning.create(reloadedGenerator, { storage: localStorage });
  assert.equal(reloadedLearning.status().approvedExamples, 1);
  const prepared = reloadedLearning.prepare();
  assert.equal(prepared.trained, true);
  assert.equal(prepared.loaded, true, "Les poids sauvegardés doivent être rechargés sans nouvel entraînement.");
  assert.equal(prepared.epochs, 0);
  assert.equal(reloadedLearning.status().model.localExamples, 1);
});

test("L'apprentissage refuse les secrets et les informations de contact", () => {
  const { window, localStorage } = loadModules();
  const learning = window.SunLearning.create(window.SunGenerator.create({ storage: localStorage }), { storage: localStorage });
  const result = learning.teach(
    "Comment configurer un compte de test ?",
    "Le mot de passe : test-secret-123 doit rester privé et ne doit pas être stocké.",
    true
  );
  assert.equal(result.saved, false);
  assert.equal(result.reason, "sensitive-content-rejected");
});

test("Le corpus documentaire alimente la génération libre et reste présent après un apprentissage approuvé", () => {
  const { window, localStorage } = loadModules();
  const generator = window.SunGenerator.create({ storage: localStorage });
  const corpus = [
    "Une fonction Python regroupe des instructions réutilisables et peut recevoir des paramètres.",
    "La validation mesure la capacité du modèle à généraliser sur des exemples qui ne servent pas à son entraînement.",
    "Une variable associe un nom à une valeur que le programme peut consulter ou modifier."
  ];
  const training = generator.train([], { epochs: 8, corpus });
  assert.equal(training.trained, true);
  assert.equal(training.corpusSentences, 3);
  assert.equal(generator.status().corpusSentences, 3);
  const reloaded = generator.train([], { corpus });
  assert.equal(reloaded.loaded, true);
  assert.equal(reloaded.corpusSentences, 3);

  const learning = window.SunLearning.create(generator, { storage: localStorage });
  const taught = learning.teach(
    "Comment apprendre JavaScript ?",
    "JavaScript permet de créer des interactions dans une page Web. On peut commencer par les variables, les fonctions et les événements.",
    true
  );
  assert.equal(taught.saved, true);
  assert.equal(generator.status().corpusSentences, 3);
});
