/*!
 * Sun Deliberation 1.0.0 — recherche locale en plusieurs passes bornées.
 * Aucun accès réseau : les reformulations restent inspectables.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SunDeliberation = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const MAX_PASSES = 3;

  function unique(values) {
    const seen = new Set();
    return values.map(value => String(value || "").trim())
      .filter(value => value.length > 2)
      .filter(value => {
        const key = value.toLowerCase().replace(/\s+/g, " ");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function plan(question, understanding) {
    const text = String(question || "").trim();
    const engine = understanding || (typeof window !== "undefined" ? window.SunUnderstanding : null);
    const analysis = engine && typeof engine.analyze === "function" ? engine.analyze(text) : null;
    const subquestions = analysis && Array.isArray(analysis.subquestions)
      ? analysis.subquestions.map(item => item.text).filter(Boolean).slice(0, MAX_PASSES)
      : [];
    const alternatives = unique(subquestions.filter(part =>
      part.toLowerCase() !== text.toLowerCase()
    ));

    if (!alternatives.length && analysis && Array.isArray(analysis.concepts) && analysis.concepts.length) {
      const concept = analysis.concepts[0];
      const related = Array.isArray(concept.relatedTerms) ? concept.relatedTerms.slice(0, 3) : [];
      if (related.length) alternatives.push(text + " " + concept.label + " " + related.join(" "));
    }

    return {
      maxPasses: MAX_PASSES,
      original: text,
      subquestions,
      alternatives: alternatives.slice(0, MAX_PASSES - 1),
      questionType: analysis ? analysis.questionType : "unknown",
      conceptIds: analysis ? analysis.conceptIds : [],
      needsContext: !!(analysis && analysis.needsContext),
      isMultiPart: !!(analysis && analysis.isMultiPartQuestion)
    };
  }

  function score(result) {
    if (!result || !result.best) return -1;
    const coverage = Number(result.coverage) || 0;
    const evidenceScore = Number(result.best.score) || 0;
    const matched = Array.isArray(result.best.matchedTokens) ? result.best.matchedTokens.length : 0;
    return coverage * 10 + Math.min(15, evidenceScore) * 0.2 + Math.min(4, matched) * 0.15;
  }

  return Object.freeze({ version: "1.0.0", maxPasses: MAX_PASSES, plan, score });
});
