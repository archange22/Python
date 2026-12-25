(function (root) {
  "use strict";
  const VERSION = "1.1.0";
  const BASE = root.SunUnderstanding || null;
  const COMMON = new Set(("a au aux avec ce ces cette dans de des du elle elles en et eux il ils je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour pourquoi quand que quel quelle quels quelles qui quoi sa sans se ses si son sous sur ta te tes toi ton toutes tout un une vos votre vous y est sont").split(/\s+/));
  const SHORTCUTS = [
    [/\bsvp\b/g, "s il vous plait"], [/\bstp\b/g, "s il te plait"],
    [/\bbjr\b/g, "bonjour"], [/\bslt\b/g, "salut"], [/\bcv\b/g, "ca va"],
    [/\bcmt\b/g, "comment"], [/\bccmt\b/g, "comment"], [/\bpk\b/g, "pourquoi"],
    [/\bpcq\b/g, "parce que"], [/\btt\b/g, "tout"], [/\bqq\b/g, "quelque"],
    [/\bjsuis\b/g, "je suis"], [/\bjveux\b/g, "je veux"], [/\bjpeux\b/g, "je peux"]
  ];
  const LEMMAS = {
    explique:"expliquer", expliques:"expliquer", expliquer:"expliquer",
    cree:"creer", crees:"creer", creez:"creer", creent:"creer", creer:"creer",
    fais:"faire", fait:"faire", faire:"faire", faites:"faire",
    veux:"vouloir", veut:"vouloir", veulent:"vouloir", voudrais:"vouloir",
    peux:"pouvoir", peut:"pouvoir", pouvez:"pouvoir", pourraient:"pouvoir",
    apprends:"apprendre", apprend:"apprendre", apprendre:"apprendre",
    comprend:"comprendre", comprends:"comprendre", comprendre:"comprendre",
    rédige:"rediger", rédiger:"rediger", écris:"ecrire", écrire:"ecrire",
    compare:"comparer", comparer:"comparer", ajoute:"ajouter", ajouter:"ajouter",
    ameliore:"ameliorer", ameliorer:"ameliorer", fonctionne:"fonctionner",
    développe:"developper", developpe:"developper", développer:"developper"
  };
  const ACTIONS = new Set(("aide analyser apprendre ajouter ameliorer calculer comparer comprendre construire corriger creer definir depanner decrire developper expliquer generer installer presenter programmer rediger resoudre structurer traduire utiliser verifier").split(" "));
  const QUESTION_WORDS = new Set(("comment pourquoi quoi que qui quel quelle quels quelles combien quand ou").split(" "));
  const FORMAT_PATTERNS = [
    ["code", /\b(code|script|programme|exemple python|html|javascript)\b/],
    ["liste", /\b(liste|points|puces|enumeration)\b/],
    ["etapes", /\b(etape|etapes|pas a pas|etape par etape|procedure)\b/],
    ["court", /\b(brièvement|bref|court|en peu de mots|resume)\b/],
    ["detaille", /\b(en detail|detaille|approfondi|complet|longuement)\b/],
    ["tableau", /\b(tableau|comparatif)\b/]
  ];

  function fold(value) {
    let text = String(value == null ? "" : value).toLowerCase()
      .replace(/[’‘\x60´]/g, "'");
    SHORTCUTS.forEach(([pattern, replacement]) => { text = text.replace(pattern, replacement); });
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\bqu'est ce que\b/g, "qu est ce que")
      .replace(/\bqu'est ce qui\b/g, "qu est ce qui")
      .replace(/\bc'est\b/g, "ce est")
      .replace(/\bj'ai\b/g, "je ai")
      .replace(/\bn'est\b/g, "ne est")
      .replace(/[^a-z0-9_+#'-]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function tokens(value) { return fold(value).match(/[a-z0-9_+#'-]+/g) || []; }
  function lemma(token) {
    const word = fold(token);
    if (LEMMAS[word]) return LEMMAS[word];
    if (word.length > 6 && /(?:aient|ions|ées|és|ées|eraient)$/.test(word)) return word.replace(/(?:aient|ions|ées|és|eraient)$/, "");
    if (word.length > 5 && word.endsWith("es")) return word.slice(0, -2);
    if (word.length > 4 && word.endsWith("s")) return word.slice(0, -1);
    return word;
  }
  function distance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let previous = Array.from({length:b.length+1}, (_,i)=>i);
    for (let i=1;i<=a.length;i++) {
      const current=[i]; let rowMinimum=i;
      for (let j=1;j<=b.length;j++) {
        const value=Math.min(current[j-1]+1, previous[j]+1, previous[j-1]+(a[i-1]===b[j-1]?0:1));
        current[j]=value; rowMinimum=Math.min(rowMinimum,value);
      }
      if (rowMinimum>limit) return limit+1;
      previous=current;
    }
    return previous[b.length];
  }
  function findTypoCandidates(list) {
    const known = new Set();
    (BASE && Array.isArray(BASE.concepts) ? BASE.concepts : []).forEach(concept => {
      const aliases = (BASE.concepts || []).find(item=>item.id===concept.id);
      if (aliases) [aliases.label].forEach(label => tokens(label).forEach(word=>known.add(word)));
    });
    ("python javascript discord intelligence artificielle programmation variable fonction boucle condition reseau neurone apprentissage automatique mathematique document explication redaction").split(" ").forEach(word=>known.add(word));
    const result=[];
    list.forEach(word => {
      if (word.length < 5 || COMMON.has(word) || known.has(word)) return;
      let best=null, bestDistance=2;
      known.forEach(candidate => {
        if (Math.abs(candidate.length-word.length)>1) return;
        const d=distance(word,candidate,1);
        if (d<bestDistance) { best=candidate; bestDistance=d; }
      });
      if (best) result.push({token:word,suggestion:best,distance:bestDistance,confidence:bestDistance===1?.78:.55});
    });
    return result.slice(0,4);
  }
  function classifyIntent(text, base) {
    const s=fold(text);
    if (!s) return "empty";
    if (/\b(compare|comparaison|difference|versus|vs)\b/.test(s)) return "compare";
    if (/\b(exemple|illustre|code|script)\b/.test(s)) return "example";
    if (/\b(pourquoi|raison|cause)\b/.test(s)) return "causal_explanation";
    if (/\b(comment|etape|procedure|methode)\b/.test(s) && /\b(creer|installer|utiliser|construire|programmer|faire|ajouter|corriger|rediger|entrainer)\b/.test(s)) return "perform_action";
    if (/\b(definition|signifie|c est quoi|qu est ce que|qui est)\b/.test(s)) return "define";
    if (/\b(explique|expliquer|comment fonctionne|decris|presente)\b/.test(s)) return "explain";
    if (/\b(resume|synthese)\b/.test(s)) return "summarize";
    if (/\b(aide|aidez|peux tu|pourrais tu)\b/.test(s)) return "help";
    if (base && base.speechAct === "question") return "question";
    return "statement";
  }
  function analyze(text, history) {
    const original=String(text == null ? "" : text);
    const normalized=fold(original);
    const words=tokens(original);
    const lemmas=words.map(lemma);
    const base=BASE && typeof BASE.analyze==="function" ? BASE.analyze(original) : null;
    const clauses=original.split(/(?<=[.!?;])\s+|\b(?:puis|ensuite|mais|cependant|également|aussi)\b/i)
      .map(item=>item.trim()).filter(Boolean);
    const negations=words.filter(word=>["ne","pas","jamais","aucun","aucune","sans","ni","plus"].includes(word));
    const actionWords=lemmas.filter(word=>ACTIONS.has(word));
    const questionWords=words.filter(word=>QUESTION_WORDS.has(word));
    const formats=FORMAT_PATTERNS.filter(([,pattern])=>pattern.test(normalized)).map(([name])=>name);
    const constraints=[];
    if (/\b(sans api|sans cle api|sans modele preentraine)\b/.test(normalized)) constraints.push("no-external-model");
    if (/\b(gratuit|gratuitement|sans payer|budget zero|0 fcfa)\b/.test(normalized)) constraints.push("free");
    if (/\b(android|telephone|mobile)\b/.test(normalized)) constraints.push("mobile");
    if (/\b(hors ligne|offline|sans internet)\b/.test(normalized)) constraints.push("offline");
    const referencePattern=/\b(ceci|cela|ca|celui ci|celle ci|ce dernier|cette derniere|il|elle|ils|elles|le meme|la meme|et ensuite|et apres)\b/;
    const refersToPrevious=referencePattern.test(normalized) || (words.length<=5 && /\b(et|avec|pour|dans)\b/.test(normalized));
    let previousTopic=null;
    if (refersToPrevious && Array.isArray(history)) {
      // The last user request is the strongest topic anchor for a follow-up.
      // Fall back to the last non-empty turn only when no user turn is available.
      const previous=history.slice().reverse().find(item=>
        item && item.role==="user" && typeof item.content==="string" && item.content.trim()
      ) || history.slice().reverse().find(item=>
        item && typeof item.content==="string" && item.content.trim()
      );
      if (previous) {
        const prior=BASE && BASE.analyze ? BASE.analyze(previous.content) : null;
        previousTopic=prior && prior.concepts && prior.concepts.length
          ? prior.concepts.slice(0,3).map(item=>item.label)
          : previous.content.slice(0,120);
      }
    }
    const frames=clauses.slice(0,8).map((clause,index)=>{
      const clauseTokens=tokens(clause);
      const clauseLemmas=clauseTokens.map(lemma);
      const verb=clauseLemmas.find(word=>ACTIONS.has(word)) || null;
      const concepts=BASE && BASE.analyze ? BASE.analyze(clause).concepts.slice(0,5).map(item=>item.id) : [];
      const negated=/\b(ne|pas|jamais|aucun|aucune|sans|ni)\b/.test(fold(clause));
      return {index:index+1,text:clause,verb,concepts,negated};
    });
    return {
      version:VERSION,normalized,tokens:words,lemmas,clauses,
      speechAct:base ? base.speechAct : (/[?？]\s*$/.test(original)?"question":"statement"),
      questionType:base ? base.questionType : "unknown",
      intent:classifyIntent(original,base),
      actionWords:Array.from(new Set(actionWords)),
      questionWords:Array.from(new Set(questionWords)),
      negations:Array.from(new Set(negations)),
      hasNegation:negations.length>0,
      requestedFormat:formats[0]||null,
      formats, constraints, refersToPrevious, previousTopic,
      frames, typoCandidates:findTypoCandidates(words),
      concepts:base && base.concepts ? base.concepts.map(item=>({id:item.id,label:item.label,confidence:item.confidence})) : [],
      relations:base && base.relations ? base.relations : [],
      coverage:words.length ? Number((words.filter(word=>word.length>2&&!COMMON.has(word)).length/words.length).toFixed(3)) : 0
    };
  }
  root.SunLanguage = Object.freeze({version:VERSION,normalize:fold,tokenize:tokens,lemma,analyze});
})(typeof window !== "undefined" ? window : self);
