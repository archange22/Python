(function (root) {
  "use strict";

  const VERSION = "1.2.0";
  const MIN_SENTENCE_LENGTH = 18;
  const MAX_SENTENCE_LENGTH = 1200;
  const STOP_WORDS = new Set(
    "a au aux avec ce ces cette dans de des du elle en et eux il ils je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour pourquoi quand que quel quelle quels quelles qui quoi sa sans se ses si son sous sur ta te tes toi ton toutes tout un une vos votre vous y".split(/\\s+/)
  );

  function normalize(value) {
    return String(value || "").toLowerCase().normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "")
      .replace(/[’‘\\x60´]/g, "'")
      .replace(/[^a-z0-9.,;:!?']+/g, " ")
      .replace(/\\s+/g, " ").trim();
  }

  // French word tokenizer: accents are normalized and punctuation stays explicit.
  function tokenize(value) {
    return normalize(value).match(/[a-z0-9]+|[.,;:!?]/g) || [];
  }

  function queryTerms(value) {
    return Array.from(new Set(tokenize(value).filter(token =>
      /^[a-z0-9]+$/.test(token) && token.length > 2 && !STOP_WORDS.has(token)
    )));
  }

  function plan(input) {
    const data = input || {};
    const query = String(data.query || "");
    const type = data.type || "explanation";
    const terms = queryTerms(query);
    const raw = Array.isArray(data.evidence) ? data.evidence : [];
    const seen = new Set();
    const candidates = [];

    raw.forEach((item, index) => {
      const sentence = String(item && item.sentence || "").trim();
      const path = String(item && item.section && item.section.path || item && item.provenance || "").trim();
      if (!sentence || sentence.length < MIN_SENTENCE_LENGTH ||
          sentence.length > MAX_SENTENCE_LENGTH || !path) return;
      const key = sentence.toLowerCase().replace(/\\s+/g, " ");
      if (seen.has(key)) return;
      seen.add(key);

      const sentenceTokens = new Set(queryTerms(sentence));
      const suppliedMatches = Array.isArray(item.matchedTokens) ? item.matchedTokens : [];
      const matched = terms.filter(term => sentenceTokens.has(term) || suppliedMatches.includes(term));
      const coverage = terms.length ? matched.length / terms.length : 0;
      const baseScore = Number(item.evidenceScore || item.score) || 0;
      const semanticScore = Number(item.semanticScore) || 0;
      const relevance = Math.min(20, baseScore) * 0.24 +
        coverage * 4 + Math.min(0.9, semanticScore) * 0.25;

      candidates.push({
        sentence, path, matchedTokens: matched,
        coverage: Number(coverage.toFixed(4)),
        relevance: Number(relevance.toFixed(4)),
        originalIndex: index
      });
    });

    candidates.sort((a, b) => b.relevance - a.relevance || a.originalIndex - b.originalIndex);
    const limit = type === "definition" ? 3 : 5;
    const sourceCounts = new Map();
    const selected = [];
    for (const item of candidates) {
      if ((sourceCounts.get(item.path) || 0) >= 3) continue;
      selected.push(item);
      sourceCounts.set(item.path, (sourceCounts.get(item.path) || 0) + 1);
      if (selected.length >= limit) break;
    }

    const matchedTerms = new Set(selected.flatMap(item => item.matchedTokens));
    const coverage = terms.length ? matchedTerms.size / terms.length : 0;
    const sources = Array.from(new Set(selected.map(item => item.path)));
    return {
      version: VERSION,
      accepted: selected.length > 0,
      reason: selected.length ? "sourced-evidence-selected" : "no-verifiable-evidence",
      type,
      queryTerms: terms,
      coverage: Number(coverage.toFixed(4)),
      claims: selected,
      sources,
      sourceCount: sources.length
    };
  }

  // The decoder only arranges evidence sentences. It does not invent factual claims.
  function decode(responsePlan) {
    const prepared = responsePlan || {};
    const selected = Array.isArray(prepared.claims) ? prepared.claims : [];
    if (!prepared.accepted || !selected.length) {
      return {
        version: VERSION,
        accepted: false,
        reason: prepared.reason || "no-verifiable-evidence",
        answer: "Je n’ai pas trouvé assez de preuves fiables pour répondre. Précise le sujet ou ajoute une source pertinente ; je préfère signaler cette limite plutôt que d’inventer."
      };
    }

    const type = prepared.type || "explanation";
    const first = selected[0].sentence;
    const remaining = selected.slice(1).map(item => item.sentence);
    let intro;
    if (type === "definition") intro = "En clair : ";
    else if (type === "example") intro = "Voici les éléments d’exemple présents dans les sources : ";
    else if (type === "procedure") intro = "Voici les étapes ou indications que les sources permettent d’établir : ";
    else if (type === "comparison") intro = "Voici les éléments de comparaison présents dans les sources : ";
    else intro = "Voici ce que les documents permettent d’expliquer : ";

    const parts = [intro + first];
    if (remaining.length) {
      const label = type === "definition" ? "Pour préciser :" :
        type === "procedure" ? "Autres indications :" :
        type === "comparison" ? "Autres éléments :" : "Pour compléter :";
      parts.push(label + "\\n" + remaining.map(sentence => "- " + sentence).join("\\n"));
    }
    parts.push((prepared.sourceCount === 1 ? "Source : " : "Sources : ") + prepared.sources.join(" ; "));

    return {
      version: VERSION,
      accepted: true,
      answer: parts.join("\\n\\n"),
      evidenceCount: selected.length,
      sources: prepared.sources,
      sourceCount: prepared.sourceCount,
      evidenceCoverage: prepared.coverage,
      method: "evidence-constrained-decoder",
      generation: "extractive-template"
    };
  }

  function generate(input) {
    return decode(plan(input));
  }

  root.SunResponse = {
    version: VERSION,
    tokenize,
    plan,
    decode,
    generate
  };
})(typeof window !== "undefined" ? window : self);
