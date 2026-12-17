"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
const read = relative => fs.readFileSync(path.join(ROOT, relative), "utf8");
const brain = read("sun-brain.js");
const ui = read("sun-ia.js");
const css = read("sun-ia.css");
const sw = read("sw.js");
const archiveBuilder = read("scripts/build_sun_discussion_pdf.py");
const knowledgeCatalog = JSON.parse(read("knowledge/catalog.json"));

test("Le moteur linguistique est chargé avant Sun Brain et disponible hors connexion", () => {
  const html = read("index.html");
  assert.ok(html.indexOf('src="./sun-understanding.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(html.indexOf('src="./sun-language.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(html.indexOf('src="./sun-generator.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(html.indexOf('src="./sun-learning.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(html.indexOf('src="./sun-code.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(html.indexOf('src="./sun-deliberation.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(sw.includes("./sun-code.js"));
  assert.ok(sw.includes("./sun-deliberation.js"));
  assert.ok(sw.includes("./sun-language.js"));
  assert.ok(sw.includes("./sun-generator.js"));
  assert.ok(sw.includes("./sun-learning.js"));
  assert.match(ui, /sunLearningForm/);
  assert.match(ui, /sunLearningConfirmed/);
  assert.match(ui, /learnFromExample/);

  assert.match(sw, /\.\/sun-understanding\.js/);
  assert.match(brain, /window\.SunUnderstanding/);
});

test("Les scripts JavaScript de Sun et de l'application sont syntaxiquement valides", () => {
  for (const file of ["sun-language-corpus.js", "sun-language.js", "sun-memory.js", "sun-evidence.js", "sun-response.js", "sun-generator.js", "sun-learning.js", "sun-reasoning.js", "sun-code.js", "sun-deliberation.js", "sun-brain.js", "sun-ia.js", "app.js", "sw.js"]) {
    assert.doesNotThrow(() => new Function(read(file)), file + " doit être analysable");
  }
});

test("Chaque leçon réellement présente est indexée et mise en cache hors connexion", () => {
  const tracks = ["ia", "python", "discord", "web"];
  const courseFiles = tracks.flatMap(track =>
    fs.readdirSync(path.join(ROOT, "courses", track))
      .filter(file => /^lesson-\d+\.md$/.test(file))
      .map(file => "courses/" + track + "/" + file)
  );

  assert.ok(courseFiles.length >= 23, "Le corpus de cours doit contenir au moins 23 leçons.");
  courseFiles.forEach(file => {
    assert.ok(brain.includes(JSON.stringify(file)), "Leçon absente de l'index de Sun : " + file);
    assert.ok(sw.includes(JSON.stringify("./" + file)), "Leçon absente du cache hors connexion : " + file);
  });
});

test("Le style ne contient plus de séquences d'échappement CSS invalides", () => {
  assert.doesNotMatch(css, /\\n/, "Un antislash-n littéral ne doit pas séparer des sélecteurs CSS.");
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const opened = (withoutComments.match(/\{/g) || []).length;
  const closed = (withoutComments.match(/\}/g) || []).length;
  assert.equal(opened, closed, "Les blocs CSS doivent être correctement refermés.");
  assert.match(css, /@media \(max-width: 700px\)/);
});

test("Les réponses affichent le code, les sources et échappent le contenu", () => {
  assert.match(ui, /function richMessageContent/);
  assert.match(ui, /escapeHtml\(code\)/);
  assert.match(ui, /sun-source-citations/);
  assert.match(ui, /data-sun-action="copy-code"/);
  assert.match(ui, /navigator\.clipboard/);
  assert.doesNotMatch(ui, /knowledge\/pdfs\/sun-discussion-global-v0\.0\.2\.pdf/,
    "L'accueil ne doit pas présenter un lien vers un PDF qui n'est pas garanti.");
});

test("Le Service Worker utilise le cache actualisé", () => {
  assert.match(sw, /academique-shell-v42/);
  assert.match(sw, /knowledge\/catalog\.json/);
  assert.match(sw, /knowledge\/french-math-foundations\.md/);
});

test("Le Service Worker exige provenance, licence et extraction vérifiées avant le cache", () => {
  assert.match(sw, /function isVerifiedPublicDocument/);
  assert.match(sw, /manual_review_complete_approved_for_publication/);
  assert.match(sw, /canonical_source_url/);
  assert.match(sw, /license_url/);
  assert.match(sw, /extraction_status/);
  assert.match(sw, /catalog\.documents\.filter\(isVerifiedPublicDocument\)/);
});

test("Sun Brain et le Service Worker appliquent les mêmes règles de provenance", () => {
  const source = sw.match(/function isVerifiedPublicDocument\(item\) \{[\s\S]*?\n\}/);
  const brainSource = brain.match(/function isVerifiedDocumentEntry\(entry\) \{[\s\S]*?\n  \}/);
  assert.ok(source && brainSource, "Les deux validateurs de provenance doivent exister.");
  const validate = new Function(source[0] + "; return isVerifiedPublicDocument;")();
  const validateBrain = new Function(brainSource[0] + "; return isVerifiedDocumentEntry;")();
  const valid = {
    approved: true,
    reviewed: true,
    verification_status: "manual_review_complete_approved_for_publication",
    path: "knowledge/imported/test.md",
    title: "Document de test",
    discipline: "test",
    author_organization: "Organisme fictif",
    canonical_source_url: "https://docs.python.org/3/",
    language: "fr",
    license: "CC BY 4.0",
    license_url: "https://creativecommons.org/licenses/by/4.0/",
    format: "pdf",
    extraction_status: "text_layer_extracted",
    extraction_method: "pypdf",
    sha256: "a".repeat(64),
    collection_date: "2026-11-28",
    publication_date: "2026-11-20"
  };
  assert.equal(validate(valid), true);
  assert.equal(validateBrain(valid), true);
  const rejected = [
    { license: "Unknown" },
    { license: "Licence" },
    { canonical_source_url: "https://docs.example.org/guide" },
    { canonical_source_url: "https://localhost/source" },
    { collection_date: "2026-02-31" },
    { publication_date: "2026-13-01" },
    { extraction_status: "failed" },
    { extraction_method: "unknown" }
  ];
  rejected.forEach(overrides => {
    const candidate = { ...valid, ...overrides };
    assert.equal(validate(candidate), false, "Service Worker : " + JSON.stringify(overrides));
    assert.equal(validateBrain(candidate), false, "Sun Brain : " + JSON.stringify(overrides));
    assert.equal(validate(candidate), validateBrain(candidate), "Les deux validateurs doivent rester alignés.");
  });
});

test("Le générateur PDF ne réapprouve jamais l'archive synthétique", () => {
  assert.match(archiveBuilder, /"approved": False/);
  assert.match(archiveBuilder, /"verification_status": "excluded_non_documentary_synthetic"/);
  assert.match(archiveBuilder, /"extraction_status": "generated_synthetic_content_not_documentary"/);
  const entry = knowledgeCatalog.documents.find(item => item.id === "discussion-global-v0.0.2");
  assert.ok(entry, "L'archive historique doit rester référencée.");
  assert.equal(entry.approved, false);
  assert.equal(entry.verification_status, "excluded_non_documentary_synthetic");
});
test("L'interface Sun 0.0.3 propose une recherche d'historique et des actions sur les réponses", () => {
  assert.match(ui, /sunHistorySearch/);
  assert.match(ui, /copy-message/);
  assert.match(ui, /Copier la réponse/);
  assert.match(ui, /composerDraft/);
  assert.match(ui, /analyzeQuestion/);
  assert.match(css, /sun-history-search-wrap/);
  assert.match(css, /sun-message-actions/);
  assert.match(css, /sun-thinking-pulse/);
});


test("L’import local exige une revue explicite et ne met pas les fichiers dans le cache réseau", () => {
  assert.match(ui, /sunDocumentFiles/);
  assert.match(ui, /accept="\.md,\.markdown,\.txt,text\/markdown,text\/plain"/);
  assert.match(ui, /sunLocalImportConfirmed/);
  assert.match(ui, /stageLocalTextFiles/);
  assert.match(ui, /addLocalDocuments\(pendingLocalImports, true\)/);
  assert.match(ui, /clearLocalDocuments/);
  assert.match(brain, /MAX_LOCAL_FILE_BYTES = 512 \* 1024/);
  assert.match(brain, /new TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(brain, /localSensitiveMarkers/);
  assert.match(brain, /Fichier local : /);
  assert.match(brain, /localOnly: true/);
  assert.doesNotMatch(sw, /knowledge\/local-only/);
  assert.doesNotMatch(sw, /sunDocumentFiles|local-import-/);
});



test("Le corpus français fournit entre 10 000 et 50 000 formulations uniques utilisables par SUN", () => {
  const html = read("index.html");
  const corpus = require("../sun-language-corpus.js");
  assert.ok(html.indexOf('src="./sun-language-corpus.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(sw.includes("./sun-language-corpus.js"));
  assert.ok(brain.includes("phraseCorpusEngine.match(query)"));
  assert.equal(corpus.stats.version, "1.1.0");
  assert.ok(corpus.stats.phrases >= 10000 && corpus.stats.phrases <= 50000);
  assert.equal(corpus.stats.unique, corpus.stats.phrases);
  assert.ok(corpus.stats.concepts >= 200);
  assert.ok(corpus.stats.templates >= 60);
  assert.equal(corpus.match("c'est quoi une fonction python ?").label, "topic_python");
  assert.equal(corpus.match("comment faire un site web responsive").label, "topic_web");
  assert.equal(corpus.match("explique les fractions simplement").label, "topic_math");
  assert.equal(corpus.match("je veux comprendre les neurones artificiels").label, "topic_ia");
  assert.equal(corpus.match("bonjour"), null);
});

test("Le moteur de raisonnement est chargé avant Sun Brain et disponible hors connexion", () => {
  const html = read("index.html");
  const reasoning = read("sun-reasoning.js");
  assert.ok(html.indexOf('src="./sun-reasoning.js"') < html.indexOf('src="./sun-brain.js"'));
  assert.ok(sw.includes("./sun-reasoning.js"));
  assert.ok(brain.includes("reasoningEngine.tryAnswer(message)"));
  assert.ok(reasoning.includes("version: '0.7.0'"));
  const engine = require("../sun-reasoning.js");
  const result = engine.selfTest();
  assert.equal(result.failed, 0, JSON.stringify(result.failures));
  assert.ok(result.passed >= 62, 'La couverture interne doit inclure les nouveaux contrôles de fiabilité.');
  assert.equal(typeof engine.analyze, 'function');
});
