(function (root) {
  "use strict";

  const VERSION = "1.1.0";
  const STOP = new Set((
    "a au aux avec ce ces cette cet dans de des du elle en est et eux il ils je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour pourquoi quand que quel quelle quels quelles qui quoi sa sans se ses si son sous sur ta te tes toi ton toutes tout un une vos votre vous y"
  ).split(/\s+/));

  function tokens(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/)
      .filter(word => word.length > 2 && !STOP.has(word));
  }

  function sourceWeight(path, section, item) {
    if (item && item.localOnly) return 0.35;
    if (/^knowledge\/imported\//.test(path)) return section && section.verified === true ? 1.35 : 0.55;
    if (/^knowledge\//.test(path)) return 1.3;
    if (/^courses\//.test(path)) return 1.2;
    if (/^pdf\//.test(path)) return 0.85;
    return 0.35;
  }

  function polarity(value) {
    const text = String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /\b(ne|n)\b.{0,35}\b(pas|jamais|aucun|aucune|plus|ni)\b|\b(aucun|aucune|jamais|impossible|interdit)\b/.test(text)
      ? "negative" : "positive";
  }

  function rank(query, items, options) {
    const config = options || {};
    const queryTokens = Array.from(new Set(tokens(query)));
    const list = Array.isArray(items) ? items : [];
    const rejected = [];
    const candidates = [];
    const seen = new Set();
    const documentFrequency = new Map();

    list.forEach(item => {
      const sentence = String(item && item.sentence || "").trim();
      if (!sentence) return;
      const unique = new Set(tokens(sentence));
      unique.forEach(token => documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1));
    });

    list.forEach((item, index) => {
      const sentence = String(item && item.sentence || "").trim();
      const section = item && item.section || {};
      const path = String(section.path || item && item.provenance || "").trim();
      if (!sentence || !path) {
        rejected.push({ index, reason: "missing-provenance" });
        return;
      }
      if (sentence.length < 18 || sentence.length > 1200) {
        rejected.push({ index, reason: "invalid-sentence-length", provenance: path });
        return;
      }
      const normalized = sentence.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(normalized)) {
        rejected.push({ index, reason: "duplicate", provenance: path });
        return;
      }
      const sentenceTokens = new Set(tokens(sentence));
      const headingTokens = new Set(tokens(section.heading));
      const titleTokens = new Set(tokens(section.title));
      const matched = queryTokens.filter(token => sentenceTokens.has(token));
      const headingMatches = queryTokens.filter(token => headingTokens.has(token) || titleTokens.has(token));
      if (!matched.length && !headingMatches.length) {
        rejected.push({ index, reason: "no-query-overlap", provenance: path });
        return;
      }
      seen.add(normalized);
      const coverage = queryTokens.length ? matched.length / queryTokens.length : 0;
      const headingCoverage = queryTokens.length ? headingMatches.length / queryTokens.length : 0;
      const idf = matched.reduce((sum, token) => {
        const df = documentFrequency.get(token) || 0;
        return sum + Math.log(1 + (list.length + 1) / (df + 1));
      }, 0);
      const source = sourceWeight(path, section, item);
      const lexical = matched.length * 1.8 + headingMatches.length * 2.6;
      const coverageScore = coverage * 4.2 + headingCoverage * 1.4;
      const baseScore = Number(item.score) || 0;
      const lengthPenalty = sentence.length < 42 ? 0.35 : sentence.length > 650 ? 0.7 : 0;
      const instructionPenalty = /^(essaie|reponds|complete|exercice|objectif|avant de|imagine que tu)/i.test(sentence) ? 2.5 : 0;
      const stalePenalty = Number.isFinite(Number(section.updatedAt)) &&
        Date.now() - Number(section.updatedAt) > 365 * 24 * 60 * 60 * 1000 ? 0.2 : 0;
      const score = lexical + coverageScore + Math.min(baseScore, 16) * 0.18 +
        Math.min(idf, 8) * 0.12 + source - lengthPenalty - instructionPenalty - stalePenalty;
      candidates.push({
        ...item,
        evidenceScore: Number(Math.max(0, score).toFixed(3)),
        evidenceCoverage: Number(coverage.toFixed(3)),
        headingCoverage: Number(headingCoverage.toFixed(3)),
        provenance: path,
        sourceWeight: source,
        matchedTokens: matched,
        polarity: polarity(sentence)
      });
    });

    candidates.sort((a, b) => b.evidenceScore - a.evidenceScore);
    const limit = Math.max(1, Math.min(10, Number(config.limit) || 5));
    const maxPerSource = Math.max(1, Math.min(4, Number(config.maxPerSource) || 3));
    const maxPerHeading = Math.max(1, Math.min(3, Number(config.maxPerHeading) || 2));
    const selected = [];
    const sourceCounts = new Map();
    const headingCounts = new Map();
    for (const item of candidates) {
      if (item.evidenceCoverage < (Number.isFinite(config.minimumCoverage) ? config.minimumCoverage : 0.12) &&
          item.headingCoverage < 0.2) continue;
      const headingKey = item.provenance + "::" + String(item.section.heading || "");
      if ((sourceCounts.get(item.provenance) || 0) >= maxPerSource) continue;
      if ((headingCounts.get(headingKey) || 0) >= maxPerHeading) continue;
      selected.push(item);
      sourceCounts.set(item.provenance, (sourceCounts.get(item.provenance) || 0) + 1);
      headingCounts.set(headingKey, (headingCounts.get(headingKey) || 0) + 1);
      if (selected.length >= limit) break;
    }

    const minimum = Number.isFinite(config.minimumScore) ? config.minimumScore : 1.5;
    const accepted = selected.filter(item => item.evidenceScore >= minimum);
    const possibleConflicts = [];
    for (let i = 0; i < accepted.length; i++) {
      for (let j = i + 1; j < accepted.length; j++) {
        const overlap = accepted[i].matchedTokens.filter(token => accepted[j].matchedTokens.includes(token));
        if (overlap.length >= 2 && accepted[i].polarity !== accepted[j].polarity) {
          possibleConflicts.push({
            first: accepted[i].provenance,
            second: accepted[j].provenance,
            sharedTerms: overlap.slice(0, 5),
            reason: "opposite-language-markers-require-context-review"
          });
        }
      }
    }
    const queryCoverage = queryTokens.length
      ? Math.max(0, ...accepted.map(item => item.evidenceCoverage))
      : 0;
    return {
      version: VERSION,
      selected: accepted,
      rejected: rejected.concat(selected.filter(item => item.evidenceScore < minimum).map(item => ({
        provenance: item.provenance, reason: "below-quality-threshold"
      }))),
      diagnostics: {
        candidates: list.length,
        ranked: candidates.length,
        selected: accepted.length,
        queryCoverage: Number(queryCoverage.toFixed(3)),
        sources: Array.from(new Set(accepted.map(item => item.provenance))).length,
        possibleConflicts
      }
    };
  }

  root.SunEvidence = { version: VERSION, rank, tokens };
})(typeof window !== "undefined" ? window : self);
