(function (root) {
  "use strict";

  const VERSION = "1.1.0";
  const MIN_SENTENCE_LENGTH = 18;

  function generate(input) {
    const data = input || {};
    const raw = Array.isArray(data.evidence) ? data.evidence : [];
    const unique = new Set();
    const evidence = [];

    raw.forEach(item => {
      const sentence = String(item && item.sentence || "").trim();
      const path = String(item && item.section && item.section.path || item && item.provenance || "").trim();
      const key = sentence.toLowerCase().replace(/\s+/g, " ");
      if (!sentence || sentence.length < MIN_SENTENCE_LENGTH || sentence.length > 1200 || !path || unique.has(key)) return;
      unique.add(key);
      evidence.push({ sentence, path, score: Number(item.evidenceScore || item.score) || 0 });
    });

    if (!evidence.length) {
      return {
        version: VERSION,
        accepted: false,
        reason: "no-verifiable-evidence",
        answer: "Je n’ai pas trouvé assez de preuves fiables pour répondre. Précise le sujet ou ajoute une source pertinente ; je préfère signaler cette limite plutôt que d’inventer."
      };
    }

    const type = data.type || "explanation";
    const paths = Array.from(new Set(evidence.map(item => item.path)));
    const selected = evidence.slice(0, type === "definition" ? 3 : 5);
    const first = selected[0].sentence;
    let intro;
    if (type === "definition") intro = "En clair : ";
    else if (type === "example") intro = "Voici l’explication à partir des exemples disponibles : ";
    else if (type === "procedure") intro = "Voici les étapes que les sources permettent d’établir : ";
    else if (type === "comparison") intro = "Voici les éléments de comparaison présents dans les sources : ";
    else intro = "Voici ce que les documents permettent d’expliquer : ";

    const parts = [intro + first];
    const remaining = selected.slice(1).map(item => item.sentence);
    if (remaining.length) {
      const label = type === "definition" ? "Pour préciser :" :
        type === "procedure" ? "À suivre :" : "Pour compléter :";
      parts.push(label + "\n" + remaining.map(sentence => "- " + sentence).join("\n"));
    }
    parts.push((paths.length === 1 ? "Source : " : "Sources : ") + paths.join(" ; "));

    return {
      version: VERSION,
      accepted: true,
      answer: parts.join("\n\n"),
      evidenceCount: selected.length,
      sources: paths,
      method: "evidence-grounded-assembly",
      confidence: Number(Math.min(0.95, 0.35 + Math.min(0.6, selected.length * 0.1)).toFixed(2))
    };
  }

  root.SunResponse = { version: VERSION, generate };
})(typeof window !== "undefined" ? window : self);
