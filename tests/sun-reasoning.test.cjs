"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
function loadModule(file, targetName) {
  const window = {};
  const source = fs.readFileSync(path.join(ROOT, file), "utf8");
  vm.runInNewContext(source, { window }, { filename: file, timeout: 10000 });
  return window[targetName];
}

test("La mémoire nettoie les tours périmés et résout les demandes de suivi", () => {
  let now = 2_000_000_000_000;
  const memory = loadModule("sun-memory.js", "SunMemory").create({
    now: () => now,
    ttlMs: 12 * 60 * 60 * 1000
  });
  const history = [
    { role: "user", content: "Explique les fractions.", createdAt: now - 1000 },
    { role: "assistant", content: "Une fraction représente un quotient.", createdAt: now - 900 },
    { role: "user", content: "Donne un exemple.", createdAt: now - 800 },
    { role: "user", content: "Ancien message", createdAt: now - 48 * 60 * 60 * 1000 },
    { role: "assistant", content: "Message futur invalide", createdAt: now + 60 * 60 * 1000 }
  ];
  const cleaned = memory.clean(history);
  assert.equal(cleaned.length, 3);
  const context = memory.resolve("Donne un exemple.", history);
  assert.equal(context.used, true);
  assert.match(context.query, /Explique les fractions/);
  assert.match(context.query, /Donne un exemple/);
  assert.ok(context.summary.length > 0);
  now += 1;
  assert.equal(memory.limits.maxChars, 12000);
});

test("La mémoire persistante n'enregistre que les notes explicitement demandées et permet l'oubli", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const Memory = loadModule("sun-memory.js", "SunMemory");
  const memory = Memory.create({ storage, now: () => 123456 });
  const saved = memory.remember("Préférence de réponse : explication en français avec un exemple.", { category: "préférence" });
  assert.equal(saved.saved, true);
  assert.equal(memory.list().length, 1);
  assert.equal(memory.recall("réponse français", { limit: 2 }).length, 1);
  assert.equal(memory.remember("Mot de passe : secret123").reason, "sensitive-content");
  assert.equal(memory.forget(saved.id), true);
  assert.equal(memory.list().length, 0);
  assert.equal(values.size, 0);

  const first = memory.remember("Préférence de style : réponses courtes et en français.", { category: "préférence" });
  const second = memory.remember("Préférence de thème : exemples de mathématiques.", { category: "préférence" });
  assert.equal(memory.forgetMatching("réponses courtes"), 1);
  assert.equal(memory.list().length, 1);
  assert.equal(memory.forgetMatching("exemples de mathématiques"), 1);
  assert.equal(memory.list().length, 0);
  assert.equal(values.size, 0);
  assert.ok(first.id && second.id);
});

test("Le classement des preuves écarte les entrées sans source, les doublons et mesure la pertinence", () => {
  const Evidence = loadModule("sun-evidence.js", "SunEvidence");
  const ranked = Evidence.rank("fraction dénominateur quotient", [
    {
      sentence: "Une fraction représente un quotient entre deux nombres avec un dénominateur non nul.",
      score: 8,
      section: { path: "knowledge/french-math-foundations.md", heading: "Fractions et nombres décimaux" }
    },
    {
      sentence: "Une fraction représente un quotient entre deux nombres avec un dénominateur non nul.",
      score: 7,
      section: { path: "knowledge/french-math-foundations.md", heading: "Fractions et nombres décimaux" }
    },
    {
      sentence: "Une équation est une égalité qui contient une inconnue.",
      score: 5,
      section: { path: "courses/mathematiques.md", heading: "Équations" }
    },
    { sentence: "Ce passage n'a aucune référence documentaire et ne doit pas être utilisé." }
  ]);
  assert.ok(ranked.selected.length >= 1);
  assert.equal(ranked.selected[0].provenance, "knowledge/french-math-foundations.md");
  assert.ok(ranked.selected[0].evidenceCoverage > 0.6);
  assert.ok(ranked.rejected.some(item => item.reason === "missing-provenance"));
  assert.ok(ranked.rejected.some(item => item.reason === "duplicate"));
  assert.ok(ranked.diagnostics.sources >= 1);
});

test("Le générateur répond à partir de preuves sourcées et s'abstient sans provenance", () => {
  const Response = loadModule("sun-response.js", "SunResponse");
  const empty = Response.generate({ query: "question inconnue", evidence: [] });
  assert.equal(empty.accepted, false);
  const unsupported = Response.generate({
    query: "question",
    evidence: [{ sentence: "Une phrase sans référence documentaire ne doit pas suffire à répondre." }]
  });
  assert.equal(unsupported.accepted, false);
  const single = Response.generate({
    query: "fraction",
    type: "definition",
    evidence: [{
      sentence: "Une fraction représente un quotient entre deux nombres.",
      section: { path: "knowledge/french-math-foundations.md" }
    }]
  });
  assert.equal(single.accepted, true);
  assert.match(single.answer, /Voici l'idée essentielle/);
  assert.match(single.answer, /Source : knowledge\/french-math-foundations\.md/);
  const semanticDefinition = Response.generate({
    query: "condition python",
    type: "definition",
    analysis: { semanticTerms: ["if"] },
    evidence: [
      {
        sentence: "Une condition est une question à laquelle Python répond par vrai ou faux.",
        section: { path: "courses/python/lesson-05.md" }
      },
      {
        sentence: "Le mot-clé if signifie « si ».",
        section: { path: "courses/python/lesson-05.md" }
      }
    ]
  });
  assert.match(semanticDefinition.answer, /mot-clé if signifie/);
  const multiple = Response.generate({
    query: "fraction dénominateur",
    evidence: [
      { sentence: "Une fraction représente un quotient entre deux nombres.", section: { path: "knowledge/french-math-foundations.md" } },
      { sentence: "Le dénominateur indique en combien de parts égales l'unité est partagée.", section: { path: "courses/mathematiques.md" } }
    ]
  });
  assert.match(multiple.answer, /Sources :/);
});

test("Le corpus est prioritairement français et couvre les principaux domaines mathématiques", () => {
  const corpus = fs.readFileSync(path.join(ROOT, "knowledge/french-math-foundations.md"), "utf8");
  const words = corpus.trim().split(/\s+/).length;
  assert.ok(words >= 5000, "Le premier corpus doit contenir au moins 5 000 mots.");
  for (const term of ["Langue prioritaire : français", "Fractions et nombres décimaux", "équations", "Géométrie plane", "Probabilités", "Expressions françaises"]) {
    assert.ok(corpus.includes(term), "Terme absent du corpus : " + term);
  }
});


test("Le graphe ne relie pas des concepts séparés par « puis »", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const separated = Understanding.analyze("Python utilise puis Discord.");
  assert.equal(separated.relations.some(edge =>
    edge.source === "text_pattern" && edge.from === "python" && edge.to === "discord"
  ), false);

  const explicit = Understanding.analyze("Python utilise Discord.");
  assert.ok(explicit.relations.some(edge =>
    edge.source === "text_pattern" && edge.from === "python" && edge.to === "discord" && edge.type === "uses"
  ));
});



test("Le lexique français reconnaît plusieurs formes conjuguées et leurs lemmes", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const analysis = Understanding.analyze("Les développeurs programment, vérifient et analysent des résultats.");
  for (const lemma of ["developpeur", "programmer", "verifier", "analyser", "resultat"]) {
    assert.ok(analysis.lemmas.includes(lemma), "Lemme absent : " + lemma);
    assert.ok(analysis.keywords.includes(lemma), "Mot-clé absent : " + lemma);
  }
});


test("Le moteur sémantique respecte les négations dans les relations", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const negative = Understanding.analyze("Python n'utilise pas Discord.");
  assert.equal(negative.hasNegation, true);
  assert.ok(negative.relations.some(edge =>
    edge.source === "text_pattern" && edge.from === "python" &&
    edge.to === "discord" && edge.type === "uses" && edge.polarity === "negative"
  ));
  assert.equal(negative.relations.some(edge =>
    edge.source === "text_pattern" && edge.from === "python" &&
    edge.to === "discord" && edge.type === "uses" && edge.polarity === "positive"
  ), false);
});

test("Le moteur signale deux propositions contradictoires sur la même relation", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const analysis = Understanding.analyze(
    "Python est un langage de programmation mais Python n'est pas un langage de programmation."
  );
  assert.equal(analysis.hasContradiction, true);
  assert.ok(analysis.contradictions.some(item =>
    item.from === "python" && item.to === "programming" && item.type === "is_a"
  ));
});

test("Le moteur décompose une demande en plusieurs opérations", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const result = Understanding.decomposeQuestion(
    "Explique Python puis compare avec JavaScript."
  );
  assert.equal(result.isMultiPart, true);
  assert.equal(result.count, 2);
  assert.ok(result.parts[0].concepts.includes("python"));
  assert.ok(result.parts[1].concepts.includes("javascript"));
});


test("L'expansion sémantique récupère des termes voisins du graphe", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const expansion = Understanding.relatedSemanticTerms("neurone", { depth: 1 });
  assert.ok(Understanding.semanticTerms("condition Python").includes("if"),
    "Les mots-clés courts du langage Python doivent être conservés dans l'expansion sémantique.");
  assert.ok(expansion.length > 0);
  assert.ok(expansion.some(item =>
    item.term === "synaptique" && item.relation === "parameter_of" && item.depth === 1
  ));
  assert.ok(expansion.every(item => item.weight > 0 && item.weight <= 0.18));
});


test("Le tokenizer français et le décodeur restent contraints aux preuves", () => {
  const Response = loadModule("sun-response.js", "SunResponse");
  assert.deepEqual(
    Array.from(Response.tokenize("Équations, fractions !")),
    ["equations", ",", "fractions", "!"]
  );

  const first = "Une fraction représente un quotient entre deux nombres avec un dénominateur non nul.";
  const second = "Le dénominateur indique en combien de parts égales l'unité est partagée.";
  const prepared = Response.buildPlan({
    query: "fraction dénominateur",
    type: "definition",
    evidence: [
      { sentence: first, section: { path: "knowledge/french-math-foundations.md" }, evidenceScore: 8 },
      { sentence: second, section: { path: "courses/mathematiques.md" }, evidenceScore: 5 },
      { sentence: first, section: { path: "knowledge/french-math-foundations.md" }, evidenceScore: 7 }
    ]
  });
  assert.equal(prepared.accepted, true);
  assert.equal(prepared.claims.length, 2);
  const decoded = Response.write(prepared);
  assert.equal(decoded.method, "semantic-plan-and-source-grounded-writing");
  assert.equal(decoded.generation, "structured-synthesis-v3");
  assert.ok(decoded.answer.toLowerCase().includes(first.toLowerCase()));
  assert.ok(decoded.answer.toLowerCase().includes(second.toLowerCase()));
  assert.match(decoded.answer, /Sources? :/);
  assert.match(decoded.answer, /Voici l'idée essentielle|Après analyse de la demande/);
  assert.ok(decoded.reasoning.steps.length >= 4);
});


test("SUN rédige une réponse en plusieurs parties à partir de son plan sémantique", () => {
  const Understanding = loadModule("sun-understanding.js", "SunUnderstanding");
  const Response = loadModule("sun-response.js", "SunResponse");
  const query = "Explique Python puis compare JavaScript.";
  const analysis = Understanding.analyze(query);
  const answer = Response.generate({
    query,
    type: "explanation",
    analysis,
    evidence: [
      {
        sentence: "Python est un langage de programmation utilisé pour écrire des scripts et des applications.",
        section: { path: "knowledge/python-practice.md" },
        score: 8
      },
      {
        sentence: "JavaScript ajoute les interactions dans une page Web et manipule le DOM.",
        section: { path: "knowledge/web-practices.md" },
        score: 6
      }
    ]
  });
  assert.equal(answer.accepted, true);
  assert.equal(answer.generation, "structured-synthesis-v3");
  assert.equal(answer.reasoning.questionCount, 2);
  assert.equal(answer.reasoning.answeredParts, 2);
  assert.match(answer.answer, /Partie 1/);
  assert.match(answer.answer, /Partie 2/);
  assert.match(answer.answer, /Après analyse de la demande/);
  assert.match(answer.answer, /Sources :/);
});


const SunReasoning = require("../sun-reasoning.js");

test("SUN Reasoning 0.6 passe tous ses autotests internes", () => {
  assert.equal(SunReasoning.version, "0.6.0");
  const report = SunReasoning.selfTest();
  assert.equal(report.failed, 0, JSON.stringify(report.failures));
  assert.ok(report.passed >= 62);
});

test("Le moteur bloque les résultats non finis et les données physiquement impossibles", () => {
  const overflow = SunReasoning.tryAnswer("10^1000");
  assert.equal(overflow.kind, "erreur");
  const discount = SunReasoning.tryAnswer("Réduction de 150 % sur 80");
  assert.equal(discount.kind, "erreur");
  const duration = SunReasoning.tryAnswer("Calcule la vitesse avec une distance de 100 m et un temps de 0 s");
  assert.equal(duration.kind, "erreur");
  const zeroBase = SunReasoning.tryAnswer("20 % de 0");
  assert.equal(zeroBase.verified, true);
  assert.equal(zeroBase.value, 0);
});

test("L'API d'analyse distingue une solution vérifiée d'une question hors domaine", () => {
  const solved = SunReasoning.analyze("Combien font 12 fois 8 ?");
  assert.equal(solved.handled, true);
  assert.equal(solved.status, "verified");
  assert.equal(solved.domain, "calcul");
  const unsupported = SunReasoning.analyze("Bonjour Sun");
  assert.equal(unsupported.handled, false);
  assert.equal(unsupported.status, "unsupported");
  assert.equal(unsupported.requiresDocumentarySource, true);
});


test("SUN calcule les statistiques descriptives et vérifie chaque résultat", () => {
  const mean = SunReasoning.tryAnswer("moyenne de 5, 7, 8 et 10");
  assert.equal(mean.kind, "statistiques");
  assert.equal(mean.value, 7.5);
  assert.equal(mean.verified, true);

  const median = SunReasoning.tryAnswer("médiane de 1, 5, 3 et 2");
  assert.equal(median.value, 2.5);
  assert.equal(median.verified, true);

  const mode = SunReasoning.tryAnswer("mode statistique de 2, 2, 3, 4");
  assert.deepEqual(Array.from(mode.value), [2]);
  assert.equal(mode.verified, true);

  const range = SunReasoning.tryAnswer("étendue de 4, 1 et 9");
  assert.equal(range.value, 8);
  assert.equal(range.verified, true);

  const variance = SunReasoning.tryAnswer("variance de 1, 2 et 3");
  assert.ok(Math.abs(variance.value - 2 / 3) < 1e-10);
  assert.equal(variance.verified, true);

  const deviation = SunReasoning.tryAnswer("écart-type de 1, 2 et 3");
  assert.ok(Math.abs(deviation.value - Math.sqrt(2 / 3)) < 1e-10);
  assert.equal(deviation.verified, true);
  assert.match(deviation.note, /population/);
});
