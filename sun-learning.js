(function (root) {
  "use strict";
  const VERSION="1.0.0";
  const KEY="sun-approved-neural-examples-v1";
  const MAX_EXAMPLES=80;
  function containsSensitiveText(value) {
    const text=String(value||"");
    return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text) ||
      /\b(?:password|mot de passe|token|api[_ -]?key|clé privée|cle privee|secret)\s*[:=]/i.test(text) ||
      /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  }
  function create(generator,options) {
    const opts=options||{},storage=opts.storage||root.localStorage||null;
    let examples=[];
    function load() {
      try {
        const saved=storage?JSON.parse(storage.getItem(KEY)||"[]"):[];
        examples=Array.isArray(saved)?saved.filter(item=>item&&typeof item.question==="string"&&typeof item.answer==="string").slice(-MAX_EXAMPLES):[];
      } catch (_) { examples=[]; }
    }
    function persist() {
      try { if(storage)storage.setItem(KEY,JSON.stringify(examples));return true; }
      catch (_) { return false; }
    }
    function train() {
      if(!generator)return {trained:false,reason:"generator-unavailable"};
      // Replay approved examples alongside reviewed local course text.
      const trainingOptions = { epochs: 4, learningRate: 0.012 };
      if (typeof opts.corpusProvider === "function") {
        let corpus = [];
        try {
          corpus = opts.corpusProvider();
        } catch (_) {
          corpus = [];
        }
        trainingOptions.corpus = Array.isArray(corpus) ? corpus : [];
      }
      return generator.train(examples.map(item=>[item.question,item.answer]), trainingOptions);
    }
    function teach(question,answer,approved) {
      const q=String(question||"").trim(),a=String(answer||"").trim();
      if(approved!==true)return {saved:false,reason:"explicit-human-approval-required"};
      if(q.length<6||q.length>700||a.length<12||a.length>1200)return {saved:false,reason:"invalid-example-length"};
      if(containsSensitiveText(q)||containsSensitiveText(a))return {saved:false,reason:"sensitive-content-rejected"};
      const duplicate=examples.some(item=>item.question.toLowerCase()===q.toLowerCase());
      if(duplicate)return {saved:false,reason:"duplicate-question"};
      examples.push({question:q,answer:a,createdAt:Date.now()});
      if(examples.length>MAX_EXAMPLES)examples=examples.slice(-MAX_EXAMPLES);
      const saved=persist();
      const training=train();
      return {saved,reason:saved?"approved-example-added":"storage-unavailable",
        examples:examples.length,training};
    }
    function remove(index) {
      if(!Number.isInteger(index)||index<0||index>=examples.length)return false;
      examples.splice(index,1);persist();train();return true;
    }
    function clear() {
      examples=[];persist();return train();
    }
    function prepare() {
      if(!generator)return {trained:false,reason:"generator-unavailable"};
      const current=generator.status();
      if(examples.length && (!current.trained || current.localExamples!==examples.length)) {
        return train();
      }
      return {trained:current.trained,loaded:true,examples:examples.length,
        localExamples:current.localExamples||0};
    }
    function status() {
      const model=generator?generator.status():null;
      return {version:VERSION,approvedExamples:examples.length,maxExamples:MAX_EXAMPLES,
        requiresHumanApproval:true,automaticConversationTraining:false,
        replayTraining:true,model};
    }
    load();
    return Object.freeze({teach,train,prepare,remove,clear,list:()=>examples.map(item=>({question:item.question,answer:item.answer,createdAt:item.createdAt})),status});
  }
  root.SunLearning=Object.freeze({version:VERSION,create,containsSensitiveText});
})(typeof window!=="undefined"?window:self);
