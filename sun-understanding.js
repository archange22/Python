(function () {
  "use strict";
  const VERSION = "1.0.0";
  const STOP = new Set("a au aux avec ce ces cette dans de des du elle en et eux il je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par pas pour qu que quelle quelles quels qui sa sans se ses son sur ta te tes toi ton tu un une vos votre vous y est sont comme donc alors tres plus moins peut peux faire fais fait avoir etre comment pourquoi quoi".split(/\s+/));
  const WORDS = {
    apprends:"apprendre", apprend:"apprendre", appris:"apprendre", apprentissage:"apprendre",
    boucles:"boucle", conditions:"condition", documents:"document", erreurs:"erreur",
    exemples:"exemple", explique:"expliquer", expliques:"expliquer", expliquer:"expliquer",
    fonctionne:"fonctionner", fonctionnement:"fonctionner", fonctions:"fonction",
    listes:"liste", modeles:"modele", modèles:"modele", neurones:"neurone",
    questions:"question", reponses:"reponse", réponses:"reponse", relations:"relation",
    reseaux:"reseau", réseaux:"reseau", sujets:"sujet", utilise:"utiliser",
    utilisent:"utiliser", variables:"variable", verifier:"verifier", vérifie:"verifier",
    donnees:"donnee", données:"donnee", veux:"vouloir", veut:"vouloir"
  };
  const NODES = [
    ["python","Python","python",["python","langage python","script python"],["programmation","fonction","variable","boucle","liste"]],
    ["programming","Programmation","python",["programmation","programmer","coder","code source"],["algorithme","fonction","variable"]],
    ["variable","Variable","python",["variable","variables"],["type","affectation","donnee"]],
    ["condition","Condition","python",["condition","conditions","if else"],["test","booleen","branche"]],
    ["loop","Boucle","python",["boucle","boucles","for","while","iteration"],["repetition","range","condition"]],
    ["function","Fonction","python",["fonction","fonctions","def","return"],["parametre","argument","retour"]],
    ["list","Liste","python",["liste","listes","liste python"],["element","index","collection"]],
    ["dictionary","Dictionnaire","python",["dictionnaire","dictionnaires","dict python"],["cle","valeur","collection"]],
    ["ai","Intelligence artificielle","ia",["ia","intelligence artificielle"],["machine learning","apprentissage automatique","reseau neuronal"]],
    ["machine-learning","Apprentissage automatique","ia",["machine learning","apprentissage automatique"],["donnee","modele","entrainement","prediction"]],
    ["deep-learning","Deep learning","ia",["deep learning","apprentissage profond"],["reseau neuronal","couche","neurone"]],
    ["neural-network","Reseau de neurones","ia",["reseau neuronal","reseaux neuronaux","reseau de neurones","reseaux de neurones"],["neurone","poids","biais","activation"]],
    ["neuron","Neurone artificiel","ia",["neurone","neurone artificiel","perceptron"],["poids","biais","activation","entree","sortie"]],
    ["training","Entrainement","ia",["entrainement","entrainer","apprentissage du modele"],["donnee","poids","modele"]],
    ["dataset","Jeu de donnees","ia",["dataset","jeu de donnees","base de donnees","corpus"],["echantillon","donnee","entrainement"]],
    ["discord","Discord","discord",["discord","serveur discord"],["bot","role","permission"]],
    ["discord-bot","Bot Discord","discord",["bot discord","bots discord","bot","bots"],["commande","token","permission"]],
    ["security","Securite informatique","discord",["securite informatique","securiser","proteger un token"],["secret","permission","validation"]],
    ["web","Developpement Web","web",["web","site web","developpement web","page web"],["html","css","javascript"]],
    ["html","HTML","web",["html"],["balise","structure","contenu"]],
    ["css","CSS","web",["css","feuille de style"],["style","apparence"]],
    ["javascript","JavaScript","web",["javascript","js"],["interaction","evenement","dom"]],
    ["document","Document","documents",["document","documents","fichier","fichiers"],["texte","source","index"]],
    ["pdf","PDF","documents",["pdf","fichier pdf"],["document","extraction","page","texte"]]
  ].map(([id,label,subject,aliases,terms])=>({id,label,subject,aliases,terms}));
  const EDGES = [
    ["python","programming","is_a"],["variable","python","used_in"],["condition","python","used_in"],
    ["loop","python","used_in"],["function","python","used_in"],["list","python","used_in"],
    ["dictionary","python","used_in"],["machine-learning","ai","part_of"],
    ["deep-learning","machine-learning","part_of"],["neural-network","ai","used_in"],
    ["neuron","neural-network","part_of"],["training","machine-learning","used_in"],
    ["dataset","training","used_by"],["discord-bot","discord","used_on"],
    ["security","discord-bot","protects"],["html","web","part_of"],["css","web","part_of"],
    ["javascript","web","part_of"],["pdf","document","is_a"]
  ];
  const BY_ID = new Map(NODES.map(node=>[node.id,node]));
  function normalize(value) {
    return String(value == null ? "" : value).toLowerCase().replace(/[’‘\x60´]/g,"'")
      .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/\bqu'est-ce que\b/g,"qu est ce que").replace(/\bqu'est-ce qui\b/g,"qu est ce qui")
      .replace(/\bc'est\b/g,"ce est").replace(/\bj'ai\b/g,"je ai")
      .replace(/\bje veux\b/g,"je vouloir").replace(/\bje voudrais\b/g,"je vouloir")
      .replace(/\bca\b/g,"cela").replace(/\bcv\b/g,"cela va")
      .replace(/\bcmt\b/g,"comment").replace(/\bccmt\b/g,"comment")
      .replace(/\bbjr\b/g,"bonjour").replace(/\bslt\b/g,"salut")
      .replace(/\bsvp\b/g,"s il vous plait")
      .replace(/[^a-z0-9_+#'.!?-]+/g," ").replace(/[!?.,;:]+/g," ")
      .replace(/\s+/g," ").trim();
  }
  function tokenize(value) { return normalize(value).match(/[a-z0-9_+#'-]+/g) || []; }
  function lemma(token) {
    const word=normalize(token);
    if(WORDS[word]) return WORDS[word];
    if(word.length>5 && word.endsWith("es")) return word.slice(0,-2);
    if(word.length>4 && word.endsWith("s")) return word.slice(0,-1);
    return word;
  }
  function matches(text,alias) {
    const phrase=normalize(alias);
    return phrase ? new RegExp("(^|\\s)"+phrase.replace(/\s+/g,"\\s+")+"($|\\s)").test(text) : false;
  }
  function questionType(text) {
    const s=normalize(text);
    if (/^(je|tu|il|elle|on|nous|vous)\b.*\bne\b.*\bpas\b/.test(s) && !/[?？]\s*$/.test(String(text).trim())) return "unknown";
    if(/\b(difference|comparer|compare|comparaison|versus|vs)\b/.test(s)||/\bentre\b.+\bet\b/.test(s)) return "comparison";
    if(/\b(c est quoi|ce est quoi|qu est ce|definition|definis|signifie|que signifie|qui est)\b/.test(s)) return "definition";
    if(/\b(exemple|illustre|illustrer|montre moi|cas concret|donne le code)\b/.test(s)) return "example";
    if(/\b(pourquoi|pour quelle raison|cause|raison de)\b/.test(s)) return "causal";
    if(/\b(resume|synthese)\b/.test(s)) return "summary";
    if(/\b(traduis|traduire|traduction)\b/.test(s)) return "translation";
    if(/\b(avis|opinion|conseil)\b/.test(s)) return "opinion";
    if(/\b(ne fonctionne pas|marche pas|erreur|bug|bloque|impossible|probleme)\b/.test(s)) return "troubleshooting";
    if(/\b(comment|explique|expliquer|fonctionne|fonctionner)\b/.test(s)) {
      if(/\b(creer|construire|faire|installer|utiliser|preparer|securiser|proteger|corriger|resoudre|programmer|developper|coder|ecrire|rediger|organiser|planifier|depanner|ouvrir|extraire|verifier|executer|tester|ajouter|modifier|gerer|entrainer)\b/.test(s)) return "procedure";
      return "explanation";
    }
    return /[?？]\s*$/.test(String(text).trim()) ? "explanation" : "unknown";
  }
  function conceptsIn(s) {
    const result=[];
    NODES.forEach(node=>{
      const aliases=node.aliases.filter(alias=>matches(s,alias));
      if(!aliases.length) return;
      const longest=Math.max(...aliases.map(alias=>normalize(alias).length));
      result.push({id:node.id,label:node.label,subject:node.subject,confidence:Number(Math.min(.99,.58+Math.min(.35,longest/80)+(aliases.length>1?.04:0)).toFixed(2)),matchedAliases:aliases,relatedTerms:node.terms.slice()});
    });
    return result.sort((a,b)=>b.confidence-a.confidence||a.label.localeCompare(b.label,"fr"));
  }
  function relationsIn(s,concepts) {
    const found=[];
    const ids=new Set(concepts.map(item=>item.id));
    EDGES.forEach(([from,to,type])=>{if(ids.has(from)&&ids.has(to))found.push({from,to,type,source:"concept_graph"});});
    const patterns=[
      [/\b(.+?)\s+(?:fait partie de|appartient a|est un element de)\s+(.+)/,"part_of"],
      [/\b(.+?)\s+(?:sert a|permet de|est utilise pour)\s+(.+)/,"used_for"],
      [/\b(.+?)\s+(?:utilise|emploie|necessite|requiert)\s+(.+)/,"uses_or_requires"],
      [/\b(.+?)\s+(?:est different de|se distingue de)\s+(.+)/,"contrasts_with"]
    ];
    patterns.forEach(([regex,type])=>{
      const match=s.match(regex); if(!match)return;
      const left=concepts.find(item=>matches(match[1],item.label)||item.matchedAliases.some(alias=>matches(match[1],alias)));
      const right=concepts.find(item=>matches(match[2],item.label)||item.matchedAliases.some(alias=>matches(match[2],alias)));
      if(left&&right)found.push({from:left.id,to:right.id,type,source:"text_pattern"});
    });
    return found.filter((item,index,all)=>all.findIndex(other=>other.from===item.from&&other.to===item.to&&other.type===item.type)===index);
  }
  function analyze(text) {
    const normalized=normalize(text), tokens=tokenize(text), lemmas=tokens.map(lemma);
    const negations=tokens.filter(token=>["pas","jamais","plus","aucun","aucune","ni","sans"].includes(token));
    const keywords=Array.from(new Set(lemmas.filter(token=>token.length>2&&!STOP.has(token)&&!["cela","est","avoir","etre"].includes(token))));
    const concepts=conceptsIn(normalized), relations=relationsIn(normalized,concepts);
    const clauses=String(text||"").split(/[,;.!?]+|\bmais\b|\bpuis\b|\bensuite\b/i).map(part=>part.trim()).filter(Boolean);
    const followUp=tokens.length<=6&&/\b(exemple|pourquoi|comment|ensuite|plus simple|developpe|continue|celui ci|celle ci|lequel|laquelle|et ca|et pour|et si)\b/.test(normalized);
    const first=String(text||"").trim();
    const speechAct=!first?"empty":(/[?？]\s*$/.test(first)||/^(qui|que|quoi|quel|quelle|comment|pourquoi|ou|quand|combien|c est quoi|ce est quoi|qu est ce)\b/.test(normalized))?"question":/^(explique|donne|montre|aide|dis|compare|resume|traduis|calcule|fais|ecris|construis|cree|analyse|cherche)\b/.test(normalized)?"directive":"statement";
    return {version:VERSION,normalized,tokens,lemmas,keywords,negations,hasNegation:negations.length>0||/\bne\b/.test(normalized),speechAct,questionType:questionType(text),concepts,relations,clauses,followUp,needsContext:followUp,primarySubject:concepts.length?concepts[0].subject:null,conceptIds:concepts.map(item=>item.id)};
  }
  function semanticTerms(text) {
    const result=analyze(text),terms=new Set(result.keywords);
    result.concepts.forEach(concept=>{
      const node=BY_ID.get(concept.id); if(!node)return;
      node.aliases.concat(node.terms).forEach(alias=>tokenize(alias).forEach(token=>{if(lemma(token).length>2)terms.add(lemma(token));}));
    });
    return Array.from(terms);
  }
  function relatedConcepts(id) {
    return EDGES.filter(edge=>edge[0]===id||edge[1]===id).map(edge=>{
      const related=edge[0]===id?edge[1]:edge[0];
      return {id:related,relation:edge[2],concept:BY_ID.get(related)?.label||related};
    });
  }
  window.SunUnderstanding=Object.freeze({
    version:VERSION,normalize,tokenize,lemma,analyze,semanticTerms,relatedConcepts,
    concepts:NODES.map(node=>({id:node.id,label:node.label,subject:node.subject})),
    relations:EDGES.map(edge=>({from:edge[0],to:edge[1],type:edge[2]}))
  });
})();