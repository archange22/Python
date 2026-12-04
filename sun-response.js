(function (root) {
  "use strict";

  const VERSION = "1.4.0";
  const MIN_SENTENCE_LENGTH = 18;
  const MAX_SENTENCE_LENGTH = 1200;
  const STOP_WORDS = new Set(
    "a au aux avec ce ces cette dans de des du elle en et eux il ils je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour pourquoi quand que quel quelle quels quelles qui quoi sa sans se ses si son sous sur ta te tes toi ton toutes tout un une vos votre vous y".split(/\s+/)
  );

  function normalize(value) {
    return String(value || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘\x60´]/g, "'")
      .replace(/[^a-z0-9.,;:!?']+/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  // French tokenizer. It preserves punctuation as units and normalizes accents.
  function tokenize(value) {
    return normalize(value).match(/[a-z0-9]+|[.,;:!?]/g) || [];
  }

  function queryTerms(value) {
    return Array.from(new Set(tokenize(value).filter(token =>
      /^[a-z0-9]+$/.test(token) && token.length > 2 && !STOP_WORDS.has(token)
    )));
  }

  function splitQuestions(query, analysis) {
    if (analysis && Array.isArray(analysis.subquestions) && analysis.subquestions.length) {
      return analysis.subquestions.map(item => ({
        text: String(item.text || "").trim(),
        type: item.type || "unknown",
        concepts: Array.isArray(item.concepts) ? item.concepts.slice() : []
      })).filter(item => item.text);
    }
    const parts = String(query || "").split(/[,;.!?]+|\b(?:puis|ensuite|mais|et aussi)\b/i)
      .map(text => text.trim()).filter(Boolean);
    return (parts.length ? parts : [String(query || "")]).map(text => ({
      text, type: "unknown", concepts: []
    }));
  }

  function prepareClaims(query, evidence, semanticTerms) {
    const terms = Array.from(new Set(queryTerms(query).concat(
      Array.isArray(semanticTerms) ? semanticTerms.filter(term => typeof term === "string") : []
    )));
    const raw = Array.isArray(evidence) ? evidence : [];
    const seen = new Set();
    const claims = [];

    raw.forEach((item, index) => {
      const sentence = String(item && item.sentence || "").trim();
      const path = String(item && item.section && item.section.path || item && item.provenance || "").trim();
      if (!sentence || sentence.length < MIN_SENTENCE_LENGTH ||
          sentence.length > MAX_SENTENCE_LENGTH || !path) return;

      const key = sentence.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key)) return;
      seen.add(key);

      const shortSemanticTerms = new Set(
        Array.isArray(semanticTerms) ? semanticTerms.filter(term => term.length <= 2) : []
      );
      const sentenceTokens = new Set(tokenize(sentence).filter(token =>
        /^[a-z0-9]+$/.test(token) && (token.length > 2 || shortSemanticTerms.has(token))
      ));
      const suppliedMatches = Array.isArray(item.matchedTokens) ? item.matchedTokens : [];
      const matched = terms.filter(term => sentenceTokens.has(term) || suppliedMatches.includes(term));
      const coverage = terms.length ? matched.length / terms.length : 0;
      const baseScore = Number(item.evidenceScore || item.score) || 0;
      const semanticScore = Number(item.semanticScore) || 0;
      const relevance = Math.min(20, baseScore) * 0.24 +
        coverage * 4 + Math.min(0.9, semanticScore) * 0.25;

      claims.push({
        sentence, path, matchedTokens: matched,
        coverage: Number(coverage.toFixed(4)),
        relevance: Number(relevance.toFixed(4)),
        originalIndex: index
      });
    });

    return claims.sort((a, b) => b.relevance - a.relevance || a.originalIndex - b.originalIndex);
  }

  function buildPlan(input) {
    const data = input || {};
    const query = String(data.query || "");
    const type = data.type || "explanation";
    const analysis = data.analysis || null;
    const advancedAnalysis = data.advancedAnalysis || analysis;
    const semanticTerms = Array.from(new Set(
      []
        .concat(analysis && Array.isArray(analysis.semanticTerms) ? analysis.semanticTerms : [])
        .concat(advancedAnalysis && Array.isArray(advancedAnalysis.semanticTerms) ? advancedAnalysis.semanticTerms : [])
    ));
    const terms = Array.from(new Set(queryTerms(query).concat(semanticTerms)));
    const questions = splitQuestions(query, analysis);
    const candidates = prepareClaims(query, data.evidence, semanticTerms);
    const sourceCounts = new Map();
    const selected = [];
    const groups = questions.map((question, index) => {
      const subTerms = Array.from(new Set(queryTerms(question.text).concat(semanticTerms)));
      const ranked = candidates.map(item => {
        const matched = subTerms.filter(term =>
          item.matchedTokens.includes(term) || queryTerms(item.sentence).includes(term)
        );
        return { item, matched, score: matched.length / Math.max(1, subTerms.length) };
      }).filter(item => item.matched.length > 0)
        .sort((a, b) => b.score - a.score || b.item.relevance - a.item.relevance);

      const local = [];
      for (const candidate of ranked) {
        if (local.length >= 2) break;
        const claim = candidate.item;
        if (selected.some(item => item.sentence === claim.sentence) ||
            local.some(item => item.sentence === claim.sentence)) continue;
        if ((sourceCounts.get(claim.path) || 0) >= 3) continue;
        local.push(claim);
        selected.push(claim);
        sourceCounts.set(claim.path, (sourceCounts.get(claim.path) || 0) + 1);
      }
      return {
        index: index + 1,
        question: question.text,
        type: question.type,
        concepts: question.concepts,
        covered: local.length > 0,
        claimCount: local.length,
        claims: local
      };
    });

    // If the subquestion split found no individual match, retain the strongest
    // source-backed passages for a single-question answer.
    if (!selected.length) {
      for (const claim of candidates.slice(0, type === "definition" ? 3 : 5)) {
        if ((sourceCounts.get(claim.path) || 0) >= 3) continue;
        selected.push(claim);
        sourceCounts.set(claim.path, (sourceCounts.get(claim.path) || 0) + 1);
      }
    }

    const matchedTerms = new Set(selected.flatMap(item => item.matchedTokens));
    const coverage = terms.length ? matchedTerms.size / terms.length : 0;
    const sources = Array.from(new Set(selected.map(item => item.path)));
    const concepts = analysis && Array.isArray(analysis.concepts)
      ? analysis.concepts.slice(0, 5).map(item => item.label || item.id).filter(Boolean)
      : [];
    const requestedFormat = advancedAnalysis && advancedAnalysis.requestedFormat || null;
    const linguisticIntent = advancedAnalysis && advancedAnalysis.intent || null;
    const contradictions = analysis && Array.isArray(analysis.contradictions)
      ? analysis.contradictions.slice(0, 5) : [];
    const unanswered = groups.filter(item => !item.covered).map(item => item.question);

    const steps = [
      { action: "understand", detail: "question_type_and_concepts_identified", concepts },
      { action: "decompose", detail: "question_split_into_parts", count: groups.length },
      { action: "retrieve", detail: "source_backed_claims_selected", count: selected.length },
      { action: "check", detail: contradictions.length ? "possible_contradictions_found" : "no_detected_relation_conflict" },
      { action: "compose", detail: unanswered.length ? "partial_answer_with_limits" : "answer_from_selected_claims" }
    ];

    return {
      version: VERSION,
      accepted: selected.length > 0,
      reason: selected.length ? "reasoned-source-plan-built" : "no-verifiable-evidence",
      query,
      type,
      queryTerms: terms,
      coverage: Number(coverage.toFixed(4)),
      concepts,
      requestedFormat,
      linguisticIntent,
      groups,
      claims: selected.slice(0, 6),
      sources,
      sourceCount: sources.length,
      unanswered,
      contradictions,
      reasoning: { steps, questionCount: groups.length, answeredParts: groups.length - unanswered.length }
    };
  }

  function lowerInitial(value) {
    const text = String(value || "").trim();
    return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  }

  function smoothFrench(value) {
    return String(value || "")
      .replace(/\bque une\b/gi, "qu'une")
      .replace(/\bque un\b/gi, "qu'un")
      .replace(/\bque il\b/gi, "qu'il")
      .replace(/\bque elle\b/gi, "qu'elle")
      .replace(/\bque on\b/gi, "qu'on")
      .replace(/\bde le\b/gi, "du")
      .replace(/\bde les\b/gi, "des")
      .replace(/\ba le\b/gi, "au")
      .replace(/\ba les\b/gi, "aux")
      .replace(/\s+/g, " ").trim();
  }

  function sentenceEnd(value) {
    const text = String(value || "").trim();
    return /[.!?]$/.test(text) ? text : text + ".";
  }

  function conceptLabel(prepared) {
    return prepared.concepts && prepared.concepts.length
      ? prepared.concepts.slice(0, 2).join(" et ")
      : "";
  }

  function introduction(prepared) {
    const label = conceptLabel(prepared);
    const subject = label ? " (" + label + ")" : "";
    if (prepared.type === "definition") {
      return "Voici l'idée essentielle" + subject + " :";
    }
    if (prepared.type === "procedure") {
      return "Voici une démarche organisée" + subject + " :";
    }
    if (prepared.type === "comparison") {
      return "Pour comparer les éléments" + subject + ", examinons chaque point séparément :";
    }
    if (prepared.type === "example") {
      return "Voici ce que les exemples disponibles permettent d'illustrer" + subject + " :";
    }
    if (prepared.requestedFormat === "court") {
      return "Voici l'essentiel" + subject + " :";
    }
    if (prepared.linguisticIntent === "perform_action" || prepared.type === "procedure") {
      return "Pour réaliser cette demande" + subject + ", suivons une démarche progressive :";
    }
    if (prepared.type === "summary") {
      return "Voici une synthèse des informations disponibles" + subject + " :";
    }
    return "Après analyse de la demande" + subject + ", voici les éléments qui permettent d'y répondre :";
  }

  function generatedClaim(claim, index, type) {
    const fact = sentenceEnd(claim.sentence);
    const body = lowerInitial(fact);
    if (type === "procedure") return smoothFrench("Étape " + (index + 1) + " — " + body);
    if (type === "causal") return smoothFrench(index === 0 ? fact : "Cette précision aide à comprendre la cause : " + body);
    if (type === "summary") return smoothFrench(index === 0 ? fact : "Autre point à retenir : " + body);
    if (type === "comparison") {
      return smoothFrench((index === 0 ? "Premier point : " : "Point suivant : ") + body);
    }
    if (type === "definition") {
      return smoothFrench(index === 0
        ? fact
        : "Un autre élément complète cette définition : " + body);
    }
    if (type === "example") {
      return smoothFrench(index === 0 ? fact : "Autre illustration : " + body);
    }
    if (index === 0) return fact;
    if (index === 1) return smoothFrench("On peut également retenir que " + body);
    return smoothFrench("Enfin, " + body);
  }

  // This writer creates its own structure and connective prose, while keeping
  // factual statements tied to source-backed claims.
  function write(prepared) {
    const claims = Array.isArray(prepared.claims) ? prepared.claims : [];
    if (!prepared.accepted || !claims.length) {
      return {
        version: VERSION,
        accepted: false,
        reason: prepared.reason || "no-verifiable-evidence",
        answer: "Je ne dispose pas d'informations suffisantes pour rédiger une réponse fiable. Je peux analyser la question, mais je ne dois pas inventer les faits qui manquent."
      };
    }

    const sections = [introduction(prepared)];
    const groupsWithClaims = (prepared.groups || []).filter(group => group.claims && group.claims.length);
    const emitted = new Set();
    let count = 0;

    if (groupsWithClaims.length > 1) {
      groupsWithClaims.forEach(group => {
        const heading = group.question
          ? "Partie " + group.index + " — " + sentenceEnd(group.question)
          : "Partie " + group.index;
        const points = [];
        group.claims.forEach(claim => {
          if (emitted.has(claim.sentence) || count >= 6) return;
          emitted.add(claim.sentence);
          points.push(generatedClaim(claim, count, prepared.type));
          count += 1;
        });
        if (points.length) sections.push(heading + "\n" + points.join("\n"));
      });
    }

    if (!count) {
      claims.forEach(claim => {
        if (emitted.has(claim.sentence) || count >= 6) return;
        emitted.add(claim.sentence);
        sections.push(generatedClaim(claim, count, prepared.type));
        count += 1;
      });
    }

    if (count > 0 && prepared.type === "procedure") {
      sections.push("Vérification : termine en contrôlant que chaque étape a produit le résultat attendu avant de poursuivre.");
    } else if (count > 1 && prepared.type === "comparison") {
      sections.push("Lecture comparative : les points doivent être examinés avec les mêmes critères pour éviter une comparaison déséquilibrée.");
    }
    const uncovered = Array.isArray(prepared.unanswered) ? prepared.unanswered : [];
    if (uncovered.length) {
      sections.push("Limite : je n'ai pas trouvé de passage suffisant pour traiter entièrement " +
        uncovered.map(item => "« " + item + " »").join(" ; ") + ".");
    }

    if (prepared.contradictions && prepared.contradictions.length) {
      sections.push("Vérification nécessaire : les informations disponibles contiennent des relations opposées. Je ne tranche pas sans source supplémentaire.");
    } else if (count > 1) {
      sections.push("En résumé, ces informations se complètent : elles répondent aux principaux éléments documentés de la demande.");
    }

    sections.push((prepared.sourceCount === 1 ? "Source : " : "Sources : ") +
      (prepared.sources || []).join(" ; "));

    return {
      version: VERSION,
      accepted: true,
      answer: sections.join("\n\n"),
      evidenceCount: count,
      sources: prepared.sources,
      sourceCount: prepared.sourceCount,
      evidenceCoverage: prepared.coverage,
      reasoning: prepared.reasoning,
      method: "semantic-plan-and-source-grounded-writing",
      generation: "structured-synthesis-v3"
    };
  }

  function generate(input) {
    return write(buildPlan(input));
  }

  root.SunResponse = {
    version: VERSION,
    tokenize,
    buildPlan,
    write,
    generate
  };
})(typeof window !== "undefined" ? window : self);
