(function (root) {
  "use strict";
  const VERSION = "1.0.0";
  const STOP = new Set("a au aux avec ce ces cette dans de des du en est et la le les un une pour par sur mon ma moi me qui que quoi comment pourquoi entre je tu il elle".split(/\s+/));
  function tokens(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(word => word.length > 2 && !STOP.has(word));
  }
  function rank(query, items, options) {
    const config = options || {};
    const queryTokens = Array.from(new Set(tokens(query)));
    const seen = new Set();
    const scored = [];
    const rejected = [];
    (Array.isArray(items) ? items : []).forEach((item, index) => {
      const sentence = String(item && item.sentence || "").trim();
      const section = item && item.section || {};
      if (!sentence || !section.path) { rejected.push({ index, reason: "missing-provenance" }); return; }
      const words = new Set(tokens(sentence));
      const heading = new Set(tokens(section.heading));
      const matched = queryTokens.filter(token => words.has(token));
      const headingMatches = queryTokens.filter(token => heading.has(token));
      const coverage = queryTokens.length ? matched.length / queryTokens.length : 0;
      if (!matched.length && !headingMatches.length) { rejected.push({ index, reason: "no-query-overlap" }); return; }
      const normalized = sentence.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(normalized)) { rejected.push({ index, reason: "duplicate" }); return; }
      seen.add(normalized);
      const path = String(section.path);
      const trustedSource = /^(courses|knowledge)\//.test(path) ? 1.5 : /^(pdf)\//.test(path) ? 1 : 0.35;
      const lexical = matched.length * 2.2 + headingMatches.length * 2.8;
      const coverageScore = coverage * 4;
      const baseScore = Number(item.score) || 0;
      const lengthPenalty = sentence.length < 35 ? 0.6 : sentence.length > 420 ? 0.4 : 0;
      const instructionPenalty = /^(essaie|reponds|complete|exercice|objectif|avant de)/i.test(sentence) ? 2.5 : 0;
      const score = lexical + coverageScore + trustedSource + Math.min(baseScore, 12) * 0.22 - lengthPenalty - instructionPenalty;
      scored.push({ ...item, evidenceScore: Number(score.toFixed(3)), evidenceCoverage: Number(coverage.toFixed(3)), provenance: path, matchedTokens: matched });
    });
    scored.sort((a, b) => b.evidenceScore - a.evidenceScore);
    const limit = Math.max(1, Math.min(8, Number(config.limit) || 5));
    const selected = [];
    const sourceCounts = new Map();
    for (const item of scored) {
      const count = sourceCounts.get(item.provenance) || 0;
      if (count >= 3 || item.evidenceCoverage < 0.15) continue;
      selected.push(item);
      sourceCounts.set(item.provenance, count + 1);
      if (selected.length >= limit) break;
    }
    const minimum = Number.isFinite(config.minimumScore) ? config.minimumScore : 1.5;
    const accepted = selected.filter(item => item.evidenceScore >= minimum);
    return {
      version: VERSION, selected: accepted,
      rejected: rejected.concat(selected.filter(item => item.evidenceScore < minimum).map(item => ({ provenance: item.provenance, reason: "below-quality-threshold" }))),
      diagnostics: { candidates: Array.isArray(items) ? items.length : 0, ranked: scored.length, selected: accepted.length, queryCoverage: queryTokens.length ? Math.max(0, ...accepted.map(item => item.evidenceCoverage)) : 0 }
    };
  }
  root.SunEvidence = { version: VERSION, rank, tokens };
})(typeof window !== "undefined" ? window : self);
