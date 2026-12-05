(function () {
  "use strict";
  const VERSION = "1.5.0";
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
    donnees:"donnee", données:"donnee", veux:"vouloir", veut:"vouloir",
    analyse:"analyser", analysent:"analyser", analyser:"analyser", analyses:"analyse",
    applique:"appliquer", appliquent:"appliquer", appliquer:"appliquer",
    apprend:"apprendre", apprennent:"apprendre", apprenons:"apprendre",
    calcule:"calculer", calculent:"calculer", calculer:"calculer",
    compare:"comparer", comparent:"comparer", comparer:"comparer",
    comprend:"comprendre", comprennent:"comprendre", comprendre:"comprendre",
    construit:"construire", construisent:"construire", construire:"construire",
    corrige:"corriger", corrigent:"corriger", corriger:"corriger",
    cree:"creer", creent:"creer", creer:"creer",
    developpe:"developper", developpent:"developper", developper:"developper",
    developpeurs:"developpeur", developpeur:"developpeur",
    extrait:"extraire", extraient:"extraire", extraire:"extraire",
    genere:"generer", generent:"generer", generer:"generer",
    organise:"organiser", organisent:"organiser", organiser:"organiser",
    programme:"programmer", programment:"programmer", programmer:"programmer",
    recherche:"rechercher", recherchent:"rechercher", rechercher:"rechercher",
    repond:"repondre", repondent:"repondre", repondre:"repondre",
    verifie:"verifier", verifient:"verifier", verifier:"verifier",
    fonctionnent:"fonctionner", fonctionnait:"fonctionner",
    probabilites:"probabilite", sciences:"science", resultats:"resultat",
    mathematiques:"mathematique", explications:"explication", connaissances:"connaissance",
    multiplie:"multiplier", multiplient:"multiplier", multipliez:"multiplier", multiplication:"multiplication",
    affiche:"afficher", affichent:"afficher", affichage:"afficher", afficher:"afficher",
    affichera:"afficher", corrige:"corriger", corrigent:"corriger", correction:"corriger",
    evalue:"evaluer", evaluent:"evaluer", evaluation:"evaluer", substitution:"substituer",
    sorties:"sortie", consoles:"console"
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
    ["pdf","PDF","documents",["pdf","fichier pdf"],["document","extraction","page","texte"]],
    ["algorithm","Algorithme","ia",["algorithme","algorithmes"],["etape","instruction","solution","calcul"]],
    ["model","Modele","ia",["modele","model","modele ia","modele neuronal"],["parametre","entrainement","prediction"]],
    ["layer","Couche neuronale","ia",["couche","couches","couche neuronale","couches cachees"],["neurone","activation","reseau"]],
    ["activation","Fonction d activation","ia",["activation","fonction d activation","relu","sigmoide","tanh"],["sortie","non linearite","neurone"]],
    ["weight","Poids","ia",["poids","poids synaptique"],["parametre","neurone","apprentissage"]],
    ["bias","Biais","ia",["biais","terme de biais"],["parametre","neurone","seuil"]],
    ["input","Entree","ia",["entree","entrees","donnee d entree"],["feature","neurone","valeur"]],
    ["output","Sortie","ia",["sortie","sorties","resultat de sortie"],["prediction","activation","neurone"]],
    ["perceptron","Perceptron","ia",["perceptron","perceptrons"],["neurone","poids","biais","activation"]],
    ["parameter","Parametre","ia",["parametre","parametres"],["poids","biais","reglage"]],
    ["prediction","Prediction","ia",["prediction","predictions","inference"],["modele","sortie","classification"]],
    ["argument","Argument","python",["argument","arguments"],["fonction","parametre","appel"]],
    ["return","Valeur de retour","python",["valeur de retour","return"],["fonction","resultat","sortie"]],
    ["boolean","Booleen","python",["booleen","booleenne","bool"],["condition","vrai","faux"]],
    ["type","Type de donnee","python",["type","types","type de donnee"],["variable","chaine","entier","booleen"]],
    ["range","Range","python",["range","fonction range"],["boucle","iteration","sequence"]],
    ["element","Element","python",["element","elements"],["liste","index","collection"]],
    ["key","Cle","python",["cle","cles","clef","clefs"],["dictionnaire","valeur","acces"]],
    ["value","Valeur","python",["valeur","valeurs"],["dictionnaire","cle","donnee"]],
    ["html-element","Element HTML","web",["element html","balise html","balise"],["html","structure","dom"]],
    ["zero-product","Produit nul","mathematiques",["produit nul","multiplication par zero","multiplier par zero","fois zero"],["multiplication","propriete","facteur","resultat zero"]],
    ["function-evaluation","Calcul d'une fonction","mathematiques",["calcul de fonction","valeur d une fonction","image d un nombre","f de x","f(x)"],["fonction","substitution","variable","image"]],
    ["python-print","Fonction print","python",["print","fonction print","instruction print","afficher du texte"],["chaine de caracteres","console","sortie standard","affichage"]],
    ["python-output","Sortie d'un programme","python",["sortie du programme","resultat du code","affichage console","sortie console"],["print","console","texte","execution"]],
    ["code-generation","Generation de code","python",["generation de code","generer du code","ecrire du code","code python"],["programme","fonction","syntaxe","exemple"]],
    ["code-correction","Correction de code","python",["corriger du code","correction de code","erreur de syntaxe","debugger"],["syntaxe","parenthese","deux points","erreur"]]
  ].map(([id,label,subject,aliases,terms])=>({id,label,subject,aliases,terms}));
  // Directed, typed knowledge graph: edges represent domain relations, not co-occurrence.
  const EDGES = [
    ["python","programming","is_a"],["variable","python","used_in"],["condition","python","used_in"],
    ["loop","python","used_in"],["function","python","used_in"],["list","python","used_in"],
    ["dictionary","python","used_in"],["machine-learning","ai","part_of"],
    ["deep-learning","machine-learning","part_of"],["neural-network","ai","used_in"],
    ["neuron","neural-network","part_of"],["training","machine-learning","used_in"],
    ["dataset","training","used_by"],["discord-bot","discord","used_on"],
    ["security","discord-bot","protects"],["html","web","part_of"],["css","web","part_of"],
    ["javascript","web","part_of"],["pdf","document","is_a"],
    ["algorithm","programming","used_in"],["model","machine-learning","used_in"],
    ["layer","neural-network","part_of"],["perceptron","neuron","is_a"],
    ["weight","neuron","parameter_of"],["bias","neuron","parameter_of"],
    ["input","neuron","feeds"],["neuron","output","produces"],
    ["activation","neuron","used_by"],["parameter","model","parameter_of"],
    ["training","model","trains"],["model","prediction","produces"],
    ["prediction","output","represented_by"],["range","loop","used_with"],
    ["boolean","condition","used_in"],["type","variable","describes"],
    ["argument","function","passed_to"],["function","return","produces"],
    ["element","list","part_of"],["key","dictionary","part_of"],
    ["value","dictionary","part_of"],["html-element","html","part_of"],
    ["css","html-element","styles"],["javascript","html-element","manipulates"],
    ["zero-product","algorithm","used_in"],["function-evaluation","function","used_in"],
    ["function-evaluation","variable","substitutes"],["python-print","python","used_in"],
    ["python-print","python-output","produces"],["code-generation","programming","produces"],
    ["code-correction","programming","improves"],["python-output","output","represented_by"]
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
  const RELATION_PATTERNS = [
    ["est pas un|est pas une|est un|est une|constitue un|constitue une","is_a"],
    ["fait partie de|appartient a|est un composant de|est compose de|comprend","part_of"],
    ["sert a|permet de|est utilise pour|a pour role de","used_for"],
    ["utilise|emploie|s appuie sur|repose sur","uses"],
    ["necessite|requiert|depend de","depends_on"],
    ["produit|genere|renvoie|retourne|fournit","produces"],
    ["alimente|transmet a|envoie a","feeds"],
    ["est different de|se distingue de|contrairement a","contrasts_with"],
    ["controle|modifie|met a jour|manipule","manipulates"],
    ["entraine|apprend|ajuste","trains"]
  ];
  function conceptPositions(clause,concepts) {
    const positions=[];
    concepts.forEach(concept=>{
      const node=BY_ID.get(concept.id); if(!node)return;
      node.aliases.forEach(alias=>{
        const phrase=normalize(alias);
        if(!phrase)return;
        let start=0,at;
        while((at=clause.indexOf(phrase,start))!==-1){
          const before=at===0?" ":clause[at-1],after=clause[at+phrase.length]||" ";
          if(!/[a-z0-9_]/.test(before)&&!/[a-z0-9_]/.test(after))
            positions.push({id:concept.id,start:at,end:at+phrase.length});
          start=at+Math.max(1,phrase.length);
        }
      });
    });
    return positions.sort((a,b)=>a.start-b.start||b.end-a.end);
  }
  function relationsIn(s,concepts) {
    const found=[];
    const ids=new Set(concepts.map(item=>item.id));
    EDGES.forEach(([from,to,type])=>{
      if(ids.has(from)&&ids.has(to))found.push({
        from,to,type,source:"concept_graph",confidence:.88,polarity:"positive",negated:false
      });
    });
    const clauses=s.split(/[,;.!?]+|\bmais\b|\bpuis\b|\bensuite\b/i).filter(Boolean);
    clauses.forEach(clause=>{
      const positions=conceptPositions(clause,concepts),unique=[];
      positions.forEach(item=>{if(!unique.some(other=>other.id===item.id))unique.push(item);});
      if(unique.length<2)return;
      const matched=RELATION_PATTERNS.find(([words])=>words.split("|").some(word=>clause.includes(word)));
      if(!matched)return;
      const type=matched[1],cue=matched[0].split("|").find(word=>clause.includes(word));
      const cueAt=clause.indexOf(cue);
      const left=unique.filter(item=>item.end<=cueAt).at(-1);
      const right=unique.find(item=>item.start>=cueAt+cue.length);
      const negated=/\b(?:ne|n)\b[^.!?]{0,45}\b(?:pas|jamais|aucun|aucune|plus|ni)\b/.test(clause)||
        /\bsans\b/.test(clause);
      const polarity=negated?"negative":"positive";
      if(left&&right&&left.id!==right.id)
        found.push({from:left.id,to:right.id,type,source:"text_pattern",confidence:.82,polarity,negated});
      else if(type==="contrasts_with"&&unique.length>=2)
        found.push({from:unique[0].id,to:unique[1].id,type,source:"text_pattern",confidence:.82,polarity,negated});
    });
    return found.filter((item,index,all)=>all.findIndex(other=>
      other.from===item.from&&other.to===item.to&&other.type===item.type&&
      (other.polarity||"positive")===(item.polarity||"positive")
    )===index);
  }
  function contradictionsIn(relations) {
    const grouped=new Map();
    relations.forEach(item=>{
      const key=[item.from,item.to,item.type].join("::");
      if(!grouped.has(key))grouped.set(key,{from:item.from,to:item.to,type:item.type,positive:[],negative:[]});
      const group=grouped.get(key);
      group[item.polarity==="negative"?"negative":"positive"].push(item.source);
    });
    return Array.from(grouped.values()).filter(item=>item.positive.length&&item.negative.length)
      .map(item=>({
        from:item.from,to:item.to,type:item.type,
        positiveSources:Array.from(new Set(item.positive)),
        negativeSources:Array.from(new Set(item.negative)),
        reason:"opposite-polarities-for-same-directed-relation"
      }));
  }
  function decomposeQuestion(text) {
    const normalized=normalize(text);
    const rawParts=normalized.split(/[,;.!?]+|\b(?:puis|ensuite|mais|et aussi)\b/i)
      .map(part=>part.trim()).filter(Boolean);
    const parts=rawParts.map((part,index)=>({
      index:index+1,text:part,type:questionType(part),
      concepts:conceptsIn(part).map(item=>item.id)
    }));
    return {count:parts.length,isMultiPart:parts.length>1,parts};
  }
  function analyze(text) {
    const normalized=normalize(text), tokens=tokenize(text), lemmas=tokens.map(lemma);
    const negations=tokens.filter(token=>["n","ne","pas","jamais","plus","aucun","aucune","ni","sans"].includes(token));
    const keywords=Array.from(new Set(lemmas.filter(token=>token.length>2&&!STOP.has(token)&&!["cela","est","avoir","etre"].includes(token))));
    const concepts=conceptsIn(normalized), relations=relationsIn(normalized,concepts);
    const contradictions=contradictionsIn(relations);
    const decomposition=decomposeQuestion(text);
    const conceptConnections=[];
    if(concepts.length<=8){
      for(let i=0;i<concepts.length;i++){
        for(let j=i+1;j<concepts.length;j++){
          relationPaths(concepts[i].id,concepts[j].id,3).forEach(connection=>{
            conceptConnections.push({
              from:connection.from,to:connection.to,length:connection.length,
              path:connection.path,confidence:connection.length===1?.86:connection.length===2?.68:.5
            });
          });
        }
      }
    }
    const clauses=String(text||"").split(/[,;.!?]+|\bmais\b|\bpuis\b|\bensuite\b/i).map(part=>part.trim()).filter(Boolean);
    const followUp=tokens.length<=6&&/\b(exemple|pourquoi|comment|ensuite|plus simple|developpe|continue|celui ci|celle ci|lequel|laquelle|et ca|et pour|et si)\b/.test(normalized);
    const first=String(text||"").trim();
    const speechAct=!first?"empty":(/[?？]\s*$/.test(first)||/^(qui|que|quoi|quel|quelle|comment|pourquoi|ou|quand|combien|c est quoi|ce est quoi|qu est ce)\b/.test(normalized))?"question":/^(explique|donne|montre|aide|dis|compare|resume|traduis|calcule|fais|ecris|construis|cree|analyse|cherche)\b/.test(normalized)?"directive":"statement";
    return {
      version:VERSION,normalized,tokens,lemmas,keywords,negations,
      hasNegation:negations.length>0||/\bne\b|\bn['’]/.test(normalized),
      speechAct,questionType:questionType(text),concepts,relations,contradictions,
      hasContradiction:contradictions.length>0,
      subquestions:decomposition.parts,isMultiPartQuestion:decomposition.isMultiPart,
      conceptConnections,clauses,followUp,needsContext:followUp,
      primarySubject:concepts.length?concepts[0].subject:null,conceptIds:concepts.map(item=>item.id)
    };
  }
  function semanticTerms(text) {
    const result=analyze(text),terms=new Set(result.keywords);
    const shortSemanticTerms = new Set(["if","elif","else","and","or","not","for","in","def","is"]);
    result.concepts.forEach(concept=>{
      const node=BY_ID.get(concept.id); if(!node)return;
      node.aliases.concat(node.terms).forEach(alias=>tokenize(alias).forEach(token=>{
        const term=lemma(token);
        if(term.length>2||shortSemanticTerms.has(term))terms.add(term);
      }));
    });
    return Array.from(terms);
  }
  function relatedSemanticTerms(text,options) {
    const opts=options||{},depth=Math.max(1,Math.min(2,Number(opts.depth)||1));
    const analysis=analyze(text),direct=new Set(analysis.keywords),found=new Map();
    analysis.concepts.forEach(source=>{
      relatedConcepts(source.id,{depth,includeReverse:true}).forEach(link=>{
        const node=BY_ID.get(link.id); if(!node)return;
        node.aliases.concat(node.terms).forEach(alias=>{
          tokenize(alias).forEach(token=>{
            const term=lemma(token);
            if((term.length<3&&!["if","elif","else","and","or","not","for","in","def","is"].includes(term))||STOP.has(term)||direct.has(term))return;
            const weight=link.depth===1?.16:.08;
            const key=term;
            const current=found.get(key);
            if(!current||weight>current.weight)found.set(key,{
              term,conceptId:link.id,relation:link.relation,
              direction:link.direction,depth:link.depth,weight
            });
          });
        });
      });
    });
    return Array.from(found.values()).slice(0,32);
  }
  function relatedConcepts(id,options) {
    const opts=options||{},depth=Math.max(1,Math.min(3,Number(opts.depth)||1));
    const includeReverse=opts.includeReverse!==false,seen=new Set([id]),queue=[{id,path:[],depth:0}],result=[];
    while(queue.length){
      const current=queue.shift();
      if(current.depth>=depth)continue;
      EDGES.forEach(([from,to,type])=>{
        let next=null,direction="forward";
        if(from===current.id)next=to;
        else if(includeReverse&&to===current.id){next=from;direction="reverse";}
        if(!next||seen.has(next))return;
        seen.add(next);
        const edge={from,to,type,direction},path=current.path.concat(edge);
        result.push({id:next,relation:type,direction,concept:BY_ID.get(next)?.label||next,depth:current.depth+1,path});
        queue.push({id:next,path,depth:current.depth+1});
      });
    }
    return result;
  }
  function relationPaths(from,to,maxDepth) {
    if(!BY_ID.has(from)||!BY_ID.has(to)||from===to)return [];
    const limit=Math.max(1,Math.min(4,Number(maxDepth)||3));
    const queue=[{id:from,path:[]}],results=[],bestDepth=new Map([[from,0]]);
    while(queue.length){
      const current=queue.shift();
      if(current.path.length>=limit)continue;
      EDGES.forEach(([edgeFrom,edgeTo,type])=>{
        let next=null,direction="forward";
        if(edgeFrom===current.id)next=edgeTo;
        else if(edgeTo===current.id){next=edgeFrom;direction="reverse";}
        if(!next)return;
        const path=current.path.concat({from:edgeFrom,to:edgeTo,type,direction});
        if(next===to){results.push({from,to,path,length:path.length});return;}
        const depth=path.length;
        if(depth<(bestDepth.get(next)??Infinity)){bestDepth.set(next,depth);queue.push({id:next,path});}
      });
    }
    return results.sort((a,b)=>a.length-b.length).slice(0,3);
  }
  window.SunUnderstanding=Object.freeze({
    version:VERSION,normalize,tokenize,lemma,analyze,decomposeQuestion,semanticTerms,relatedSemanticTerms,relatedConcepts,relationPaths,
    concepts:NODES.map(node=>({id:node.id,label:node.label,subject:node.subject})),
    relations:EDGES.map(edge=>({from:edge[0],to:edge[1],type:edge[2],directed:true}))
  });
})();