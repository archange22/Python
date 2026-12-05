(function (root) {
  "use strict";
  const VERSION = "1.1.0";
  const STORAGE_KEY = "sun-neural-generator-v2";
  const BOS = "<bos>", UNK = "<unk>", EOS = "<eos>";
  const EMBED = 12, HIDDEN = 32, CONTEXT = 3;
  const SEED_PAIRS = [
    ["Explique la programmation", "La programmation consiste à écrire des instructions qu'un ordinateur exécute pour accomplir une tâche."],
    ["Qu'est-ce qu'une variable en Python", "Une variable est un nom associé à une valeur que le programme peut utiliser et modifier."],
    ["Comment apprendre Python", "Pour apprendre Python, avance progressivement. Comprends les variables, les conditions, les boucles, puis les fonctions et les collections."],
    ["Explique un réseau de neurones", "Un réseau de neurones est un modèle informatique composé de neurones artificiels reliés entre eux. Il ajuste ses paramètres pendant l'entraînement."],
    ["Comment fonctionne l'apprentissage automatique", "L'apprentissage automatique utilise des exemples pour ajuster un modèle. Le modèle repère des régularités puis produit une prédiction."],
    ["Pourquoi faut-il vérifier une information", "Vérifier une information permet de distinguer un fait démontré d'une hypothèse. Une source fiable et un raisonnement cohérent réduisent les erreurs."],
    ["Comment organiser une réponse", "Commence par répondre directement à la question. Développe ensuite les idées dans un ordre logique et termine par une conclusion courte."],
    ["Comment résoudre un problème", "Décris le problème, rassemble les informations utiles, propose une méthode, puis vérifie chaque étape avant de retenir le résultat."],
    ["Explique la différence entre une idée et une preuve", "Une idée propose une explication possible. Une preuve apporte des éléments vérifiables qui permettent de soutenir ou de réfuter cette explication."],
    ["Comment améliorer un texte", "Relis le texte pour vérifier la clarté, la grammaire et l'ordre des idées. Supprime les répétitions et relie les paragraphes."],
    ["Que faire quand je ne comprends pas", "Identifie le mot ou l'étape qui bloque. Reformule la question plus simplement, puis traite une seule difficulté à la fois."],
    ["Comment créer un petit projet", "Définis un objectif limité, découpe-le en tâches, réalise une première version, teste-la et améliore-la à partir des résultats."],
    ["Explique ce qu'est une intelligence artificielle", "Une intelligence artificielle est un système informatique conçu pour accomplir des tâches qui demandent normalement certaines capacités humaines, comme analyser ou classer des informations."],
    ["Comment fonctionne une fonction Python", "Une fonction regroupe des instructions sous un nom. On l'appelle pour réutiliser ce bloc et elle peut recevoir des paramètres puis renvoyer un résultat."],
    ["Comment comparer deux solutions", "Définis les mêmes critères pour les deux solutions. Compare leurs avantages, leurs limites, leur coût et les contraintes de mise en œuvre."],
    ["Pourquoi un modèle neuronal fait des erreurs", "Un modèle neuronal peut se tromper si les données sont insuffisantes, déséquilibrées ou différentes des exemples d'entraînement. Il faut mesurer ses résultats et corriger ses limites."],
    ["Comment apprendre à rédiger", "Prépare les idées principales, construis un plan, rédige chaque partie autour d'une idée et vérifie les transitions ainsi que la conclusion."],
    ["Comment expliquer un concept simplement", "Commence par une définition courte, donne une analogie prudente, puis présente un exemple concret et précise les limites de cet exemple."]
  ];
  const GENERAL_CORPUS = [
    "Une réponse claire présente d'abord l'idée principale et développe ensuite les détails nécessaires.",
    "Une explication peut suivre une définition, un fonctionnement, un exemple et une limite.",
    "Une démarche organisée contient un objectif, des étapes et une vérification du résultat.",
    "La qualité d'une réponse dépend de la précision de la question et de la fiabilité des informations.",
    "Un exemple aide à comprendre une notion mais ne prouve pas que tous les cas fonctionnent de la même manière.",
    "Une hypothèse doit être examinée avec des observations et des arguments vérifiables.",
    "Un raisonnement cohérent relie les prémisses aux conclusions sans ajouter une information non justifiée.",
    "Un programme exécute des instructions dans un ordre défini par son code.",
    "Les données servent à entraîner, évaluer ou utiliser un modèle informatique.",
    "L'entraînement modifie les poids du réseau afin de réduire une erreur mesurée sur des exemples.",
    "Une validation indépendante permet de vérifier si le modèle généralise au-delà des exemples appris.",
    "La mémoire locale conserve uniquement les informations prévues par l'application sur cet appareil.",
    "Une amélioration doit être testée avant d'être considérée comme réussie.",
    "Quand une information manque, il vaut mieux signaler l'incertitude que fabriquer une réponse.",
    "La rédaction structurée utilise des paragraphes courts, des connecteurs logiques et une conclusion utile."
  ];
  function tokenize(text) {
    return String(text||"").toLocaleLowerCase("fr").match(/[a-zà-öø-ÿ0-9_+#]+|[.,;:!?]/gi) || [];
  }
  function hash(text) {
    let value=2166136261;
    for (let i=0;i<text.length;i++) { value^=text.charCodeAt(i); value=Math.imul(value,16777619); }
    return value>>>0;
  }
  function randomFor(seed) {
    let n=seed>>>0;
    return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
  }
  function softmax(logits,temperature) {
    const t=Math.max(.45,Math.min(1.5,Number(temperature)||.85));
    const max=Math.max(...logits);
    const exps=logits.map(value=>Math.exp(Math.max(-30,Math.min(30,(value-max)/t))));
    const sum=exps.reduce((a,b)=>a+b,0)||1;
    return exps.map(value=>value/sum);
  }
  function makeSequences(extraPairs, extraCorpus) {
    const pairs=SEED_PAIRS.concat(Array.isArray(extraPairs)?extraPairs:[]);
    const sequences=pairs.map(([question,answer]) =>
      [BOS,"question"].concat(tokenize(question),["réponse"],tokenize(answer),[EOS])
    );
    GENERAL_CORPUS.forEach(sentence => sequences.push([BOS,BOS].concat(tokenize(sentence),[EOS])));
    (Array.isArray(extraCorpus)?extraCorpus:[]).forEach(sentence => {
      const tokens=tokenize(sentence);
      if(tokens.length>=7 && tokens.length<=42) sequences.push([BOS,BOS].concat(tokens,[EOS]));
    });
    return sequences;
  }
  function buildDataset(sequences) {
    const vocab=[BOS,UNK,EOS,"question","réponse"];
    const seen=new Set(vocab);
    sequences.forEach(seq=>seq.forEach(token=>{if(!seen.has(token)){seen.add(token);vocab.push(token);}}));
    const index=new Map(vocab.map((token,i)=>[token,i]));
    const train=[],validation=[];
    sequences.forEach((seq,sequenceIndex)=>{
      for (let i=2;i<seq.length;i++) {
        const context=seq.slice(Math.max(0,i-CONTEXT),i);
        while(context.length<CONTEXT)context.unshift(BOS);
        const sample={context:context.map(token=>index.get(token)??index.get(UNK)),target:index.get(seq[i]),sequence:sequenceIndex};
        (sequenceIndex%5===0?validation:train).push(sample);
      }
    });
    return {vocab,index,train,validation};
  }
  function initModel(vocabSize,seed) {
    const rnd=randomFor(seed);
    const embeddings=Array.from({length:vocabSize},()=>Array.from({length:EMBED},()=> (rnd()-.5)*.12));
    const w1=Array.from({length:HIDDEN},()=>Array.from({length:CONTEXT*EMBED},()=> (rnd()-.5)*.12));
    const b1=new Array(HIDDEN).fill(0);
    const w2=Array.from({length:vocabSize},()=>Array.from({length:HIDDEN},()=> (rnd()-.5)*.08));
    const b2=new Array(vocabSize).fill(0);
    return {embeddings,w1,b1,w2,b2};
  }
  function validModel(model,size) {
    return !!(model && model.version===VERSION &&
      Array.isArray(model.embeddings) && model.embeddings.length===size &&
      model.embeddings.every(row=>Array.isArray(row)&&row.length===EMBED) &&
      Array.isArray(model.w1)&&model.w1.length===HIDDEN &&
      model.w1.every(row=>Array.isArray(row)&&row.length===CONTEXT*EMBED) &&
      Array.isArray(model.b1)&&model.b1.length===HIDDEN &&
      Array.isArray(model.w2)&&model.w2.length===size &&
      model.w2.every(row=>Array.isArray(row)&&row.length===HIDDEN) &&
      Array.isArray(model.b2)&&model.b2.length===size);
  }
  function forward(model,context) {
    const x=[];
    context.forEach(id=>model.embeddings[id].forEach(value=>x.push(value)));
    const hidden=model.w1.map((row,h)=>{
      let sum=model.b1[h];
      for(let j=0;j<x.length;j++)sum+=row[j]*x[j];
      return Math.tanh(sum);
    });
    const logits=model.w2.map((row,k)=>{
      let sum=model.b2[k];
      for(let h=0;h<HIDDEN;h++)sum+=row[h]*hidden[h];
      return sum;
    });
    return {x,hidden,probabilities:softmax(logits,1),logits};
  }
  function lossOn(model,samples) {
    if(!samples.length)return null;
    let total=0;
    samples.forEach(sample=>{
      const out=forward(model,sample.context);
      total-=Math.log(Math.max(1e-9,out.probabilities[sample.target]));
    });
    return total/samples.length;
  }
  function cloneModel(model) {
    return {
      embeddings:model.embeddings.map(row=>row.slice()),
      w1:model.w1.map(row=>row.slice()),b1:model.b1.slice(),
      w2:model.w2.map(row=>row.slice()),b2:model.b2.slice()
    };
  }
  function trainEpoch(model,samples,learningRate,random) {
    const order=samples.map((_,i)=>i);
    for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    let totalLoss=0;
    for(const sampleIndex of order) {
      const sample=samples[sampleIndex],out=forward(model,sample.context);
      totalLoss-=Math.log(Math.max(1e-9,out.probabilities[sample.target]));
      const error=out.probabilities.slice();
      error[sample.target]-=1;
      const back=new Array(HIDDEN).fill(0);
      for(let k=0;k<error.length;k++)for(let h=0;h<HIDDEN;h++)back[h]+=error[k]*model.w2[k][h];
      const hiddenGradient=back.map((value,h)=>value*(1-out.hidden[h]*out.hidden[h]));
      const gradX=new Array(CONTEXT*EMBED).fill(0);
      for(let h=0;h<HIDDEN;h++)for(let j=0;j<gradX.length;j++)gradX[j]+=model.w1[h][j]*hiddenGradient[h];
      // Clipped SGD with momentum keeps on-device training inexpensive.
      const rate=learningRate;
      for(let k=0;k<error.length;k++){
        const delta=Math.max(-2,Math.min(2,error[k]));
        for(let h=0;h<HIDDEN;h++)model.w2[k][h]-=rate*(delta*out.hidden[h]+.00002*model.w2[k][h]);
        model.b2[k]-=rate*delta;
      }
      for(let h=0;h<HIDDEN;h++){
        const delta=Math.max(-2,Math.min(2,hiddenGradient[h]));
        for(let j=0;j<gradX.length;j++)model.w1[h][j]-=rate*(delta*out.x[j]+.00002*model.w1[h][j]);
        model.b1[h]-=rate*delta;
      }
      sample.context.forEach((id,position)=>{
        const offset=position*EMBED;
        for(let d=0;d<EMBED;d++)model.embeddings[id][d]-=rate*(gradX[offset+d]+.00002*model.embeddings[id][d]);
      });
    }
    return totalLoss/Math.max(1,order.length);
  }
  function renderTokens(tokens) {
    let text="";
    tokens.forEach(token=>{
      if ([".",",",";",":","!","?"].includes(token)) text=text.trimEnd()+token+" ";
      else text+=token+" ";
    });
    return text.trim().replace(/\s+/g," ");
  }
  function create(options) {
    const opts=options||{};
    const storage=opts.storage || root.localStorage || null;
    let extraPairs=[];
    let extraCorpus=[];
    let data=null,model=null,signature="",report=null;
    function readSaved() {
      try { return storage ? JSON.parse(storage.getItem(STORAGE_KEY)||"null") : null; }
      catch (_) { return null; }
    }
    function save() {
      if(!storage||!model||!data)return false;
      try {
        storage.setItem(STORAGE_KEY,JSON.stringify({
          version:VERSION,signature,model:{version:VERSION,...model},report
        }));
        return true;
      } catch (_) { return false; }
    }
    function ensureTrained() {
      if(model && data)return true;
      return train(extraPairs).trained;
    }
    function train(pairs,trainingOptions) {
      const additional=Array.isArray(pairs)?pairs:[];
      extraPairs=additional.filter(item=>Array.isArray(item)&&item.length>=2)
        .map(item=>[String(item[0]).slice(0,700),String(item[1]).slice(0,1200)]).slice(-80);
      if(Array.isArray(trainingOptions&&trainingOptions.corpus)) {
        const seenCorpus=new Set();
        extraCorpus=trainingOptions.corpus.map(value=>String(value||"").replace(/\s+/g," ").trim())
          .filter(value=>value.length>=35 && value.length<=260)
          .filter(value=>{const key=value.toLocaleLowerCase("fr");if(seenCorpus.has(key))return false;seenCorpus.add(key);return true;})
          .slice(0,120);
      }
      const sequences=makeSequences(extraPairs,extraCorpus);
      const built=buildDataset(sequences);
      const newSignature=hash(sequences.map(seq=>seq.join(" ")).join("\n")).toString(16)+"|"+built.vocab.length;
      data=built; signature=newSignature;
      const saved=readSaved();
      if(saved && saved.version===VERSION && saved.signature===newSignature &&
          validModel(saved.model,built.vocab.length)){
        model=saved.model;report=saved.report||null;
        return {trained:true,loaded:true,epochs:0,vocabulary:built.vocab.length,trainingSamples:built.train.length,validationSamples:built.validation.length,corpusSentences:extraCorpus.length,validationLoss:report&&report.validationLoss};
      }
      model=initModel(built.vocab.length,hash(newSignature));
      const random=randomFor(hash(newSignature)^0x9e3779b9);
      const maxEpochs=Math.max(4,Math.min(24,Number(trainingOptions&&trainingOptions.epochs)||12));
      const rate=Math.max(.006,Math.min(.05,Number(trainingOptions&&trainingOptions.learningRate)||.022));
      let bestLoss=Infinity,best=cloneModel(model),bestEpoch=0,stale=0,epochs=0;
      for(let epoch=1;epoch<=maxEpochs;epoch++){
        trainEpoch(model,built.train,rate,random);
        const validationLoss=lossOn(model,built.validation)||lossOn(model,built.train)||0;
        epochs=epoch;
        if(validationLoss<bestLoss-0.001){
          bestLoss=validationLoss;best=cloneModel(model);bestEpoch=epoch;stale=0;
        } else stale++;
        if(stale>=4)break;
      }
      model=best;
      report={
        epochs, bestEpoch, validationLoss:Number(bestLoss.toFixed(4)),
        trainingSamples:built.train.length,validationSamples:built.validation.length,
        vocabulary:built.vocab.length,corpusSentences:extraCorpus.length,
        optimizer:"clipped-sgd-with-l2-regularization",
        architecture:"3-token-context-embedding-mlp"
      };
      const savedSuccessfully=save();
      return {trained:true,loaded:false,epochs,bestEpoch,validationLoss:report.validationLoss,
        trainingSamples:built.train.length,validationSamples:built.validation.length,
        vocabulary:built.vocab.length,corpusSentences:extraCorpus.length,saved:savedSuccessfully};
    }
    function generate(prompt,generationOptions) {
      const query=String(prompt||"").trim();
      if(!query)return {accepted:false,text:"",reason:"empty-prompt",confidence:0};
      ensureTrained();
      const queryTokens=tokenize(query);
      const oov=queryTokens.filter(token=>!data.index.has(token)).length/Math.max(1,queryTokens.length);
      const prefix=["question"].concat(queryTokens,["réponse"]).slice(-CONTEXT);
      const context=prefix.map(token=>data.index.get(token)??data.index.get(UNK));
      const random=randomFor(hash(query+"|"+String(generationOptions&&generationOptions.seed||"sun")));
      const output=[],probabilities=[];
      const maximum=Math.max(8,Math.min(56,Number(generationOptions&&generationOptions.maxTokens)||42));
      for(let step=0;step<maximum;step++){
        const result=forward(model,context);
        const ranked=result.probabilities.map((probability,index)=>({probability,index}))
          .filter(item=>data.vocab[item.index]!==BOS && data.vocab[item.index]!== "question" && data.vocab[item.index]!=="réponse")
          .sort((a,b)=>b.probability-a.probability).slice(0,6);
        if(!ranked.length)break;
        const weights=ranked.map(item=>Math.pow(item.probability,1/Math.max(.55,Math.min(1.4,Number(generationOptions&&generationOptions.temperature)||.82))));
        const total=weights.reduce((a,b)=>a+b,0)||1;
        let draw=random()*total,chosen=ranked[0];
        for(let i=0;i<ranked.length;i++){draw-=weights[i];if(draw<=0){chosen=ranked[i];break;}}
        const token=data.vocab[chosen.index];
        if(token===EOS)break;
        if(token===UNK)break;
        output.push(token);probabilities.push(chosen.probability);
        context.push(chosen.index);context.shift();
        if([".","!","?"].includes(token)&&output.length>=8)break;
      }
      const text=renderTokens(output);
      const words=output.filter(token=>/^[a-zà-öø-ÿ0-9_+#]+$/i.test(token));
      const unique= new Set(words);
      const repetition=words.length?1-unique.size/words.length:1;
      const confidence=probabilities.length?probabilities.reduce((a,b)=>a+b,0)/probabilities.length:0;
      // Keep low-confidence samples out of the user-facing answer path.
      // This conservative gate is intentional: a fluent-looking fragment is not
      // evidence that the model has learned reliable language generation.
      const lexicalQuality = words.length >= 8 && repetition < .34 &&
        !/\b(?:<unk>|question|réponse)\b/i.test(text) &&
        !/(?:,,|\.\.|!!|\?\?)/.test(text);
      const accepted = lexicalQuality && confidence >= .12 && oov <= .45;
      return {accepted,text:accepted?(text.charAt(0).toLocaleUpperCase("fr")+text.slice(1)):"",draft:text,
        reason:accepted?"neural-draft-generated":"low-quality-neural-sample",
        confidence:Number(confidence.toFixed(4)),oovRate:Number(oov.toFixed(4)),
        qualityGate:{minimumWords:8,minimumMeanTokenConfidence:.12,maximumRepetition:.34,maximumOovRate:.45},
        tokens:output.length,architecture:"3-token-context-embedding-mlp",verified:false};
    }
    function status() {
      return {version:VERSION,trained:Boolean(model),vocabulary:data?data.vocab.length:0,
        parameters:model?model.embeddings.length*EMBED+HIDDEN*CONTEXT*EMBED+HIDDEN+model.w2.length*HIDDEN+model.b2.length:0,
        report:report,seedPairs:SEED_PAIRS.length,localExamples:extraPairs.length,
        corpusSentences:extraCorpus.length,
        architecture:"3-token-context-embedding-mlp",training:"local-backpropagation"};
    }
    return Object.freeze({version:VERSION,train,generate,status});
  }
  root.SunGenerator=Object.freeze({version:VERSION,create,seedPairCount:SEED_PAIRS.length});
})(typeof window!=="undefined"?window:self);
