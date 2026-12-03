(function (root) {
  "use strict";
  const VERSION = "1.0.0";
  function generate(input) {
    const data = input || {};
    const evidence = Array.isArray(data.evidence) ? data.evidence : [];
    if (!evidence.length) return {
      version: VERSION, accepted: false,
      answer: "Je n’ai pas trouvé assez de preuves fiables pour répondre. Précise le sujet ou ajoute une source pertinente ; je préfère signaler cette limite plutôt que d’inventer."
    };
    const type = data.type || "explanation";
    const first = evidence[0];
    const intro = type === "definition" ? "En clair : " :
      type === "example" ? "Voici ce que montrent les sources : " :
      type === "procedure" ? "Voici les éléments utiles pour avancer : " :
      "Voici l’explication que les sources permettent de construire : ";
    const sentences = [];
    evidence.forEach(item => {
      const sentence = String(item.sentence || "").trim();
      if (sentence && !sentences.includes(sentence)) sentences.push(sentence);
    });
    const paths = Array.from(new Set(evidence.map(item => item.section && item.section.path).filter(Boolean)));
    if (!sentences.length || !paths.length) return {
      version: VERSION, accepted: false,
      answer: "Les éléments retrouvés ne disposent pas d’une provenance suffisante. Je ne peux pas construire une réponse vérifiable."
    };
    const answer = intro + sentences[0] +
      (sentences.length > 1 ? "\n\nPour compléter :\n" + sentences.slice(1, 4).map(s => "- " + s).join("\n") : "") +
      "\n\nSources : " + paths.join(" ; ");
    return { version: VERSION, accepted: true, answer, evidenceCount: sentences.length, sources: paths };
  }
  root.SunResponse = { version: VERSION, generate };
})(typeof window !== "undefined" ? window : self);
