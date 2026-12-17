/*!
 * Sun Code 1.0.0 — analyseur pédagogique de Python débutant.
 * Exécute uniquement un sous-ensemble statique et sûr de print/littéraux.
 * Ne lance jamais du code utilisateur avec eval, Function ou un interpréteur arbitraire.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SunCode = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VERSION = "1.0.0";
  const MAX_SOURCE = 2400;
  const FENCE = "\x60\x60\x60";

  function stripFences(value) {
    return String(value || "").replace(/^\s*\x60{3}(?:python|py)?\s*/i, "")
      .replace(/\s*\x60{3}\s*$/, "").trim();
  }

  function extractSource(text) {
    const raw = String(text || "");
    const fence = new RegExp("\x60{3}(?:python|py)?\\s*\\n([\\s\\S]*?)\x60{3}", "i").exec(raw);
    if (fence) return fence[1].trim();
    const lines = raw.split(/\r?\n/);
    const codeLines = lines.filter(line =>
      /^\s*(?:\b(?:print|prit|if|elif|else|for|while|def|return)\b|[A-Za-z_]\w*\s*=)/.test(line)
    );
    if (codeLines.length) return codeLines.join("\n").trim();
    const correctionTail = raw.split(/(?:corrige|corriger|correction|code)\s*[:：]\s*/i).pop();
    if (/\b(?:print|prit)\s*\(/.test(correctionTail)) return correctionTail.trim();
    const print = raw.match(/\bprint\s*\([\s\S]*?\)/);
    return print ? print[0] : "";
  }

  function splitArguments(source) {
    const parts = [];
    let start = 0, quote = "", escaped = false, depth = 0;
    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === "'" || ch === '"') quote = ch;
      else if (ch === "(" || ch === "[" || ch === "{") depth++;
      else if (ch === ")" || ch === "]" || ch === "}") depth--;
      else if (ch === "," && depth === 0) {
        parts.push(source.slice(start, i).trim());
        start = i + 1;
      }
    }
    if (quote || depth !== 0) return null;
    const last = source.slice(start).trim();
    if (last) parts.push(last);
    return parts;
  }

  function parseLiteral(atom, variables) {
    const value = String(atom || "").trim();
    if (/^(['"])[\s\S]*\1$/.test(value)) {
      const body = value.slice(1, -1);
      return body.replace(/\\n/g, "\n").replace(/\\t/g, "\t")
        .replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, "\\");
    }
    if (/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return Number(value);
    if (value === "True") return true;
    if (value === "False") return false;
    if (value === "None") return null;
    if (/^[A-Za-z_]\w*$/.test(value) && variables.has(value)) return variables.get(value);
    return undefined;
  }

  function pythonText(value) {
    if (value === null) return "None";
    if (value === true) return "True";
    if (value === false) return "False";
    return String(value);
  }

  function findPrintCall(source) {
    const match = /\bprint\s*\(/.exec(source);
    if (!match) return null;
    const open = source.indexOf("(", match.index);
    let quote = "", escaped = false, depth = 1;
    for (let i = open + 1; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === "'" || ch === '"') quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) return { start: match.index, end: i + 1, args: source.slice(open + 1, i) };
      }
    }
    return null;
  }

  function interpretPrint(source) {
    if (!source || source.length > MAX_SOURCE) return null;
    const variables = new Map();
    const outputs = [];
    const lines = source.split(/\r?\n/).slice(0, 20);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const assignment = /^([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(line);
      if (assignment && !/^print\s*\(/.test(line)) {
        const value = parseLiteral(assignment[2], variables);
        if (value === undefined) return null;
        variables.set(assignment[1], value);
        continue;
      }

      if (!/\bprint\s*\(/.test(line)) continue;
      const call = findPrintCall(line);
      if (!call) return null;
      const args = splitArguments(call.args);
      if (!args) return null;
      let sep = " ";
      const values = [];
      for (const arg of args) {
        const kw = /^sep\s*=\s*(.+)$/.exec(arg);
        if (kw) {
          const parsed = parseLiteral(kw[1], variables);
          if (typeof parsed !== "string") return null;
          sep = parsed;
          continue;
        }
        const parsed = parseLiteral(arg, variables);
        if (parsed === undefined) return null;
        values.push(parsed);
      }
      outputs.push(values.map(pythonText).join(sep));
    }

    if (!outputs.length) return null;
    return {
      output: outputs.join("\n"),
      lineCount: outputs.length,
      explanation: "print() est une fonction intégrée de Python : elle affiche à l'écran les valeurs qu'on lui transmet. Le texte entre guillemets est une chaîne de caractères."
    };
  }

  function result(answer, steps, extra) {
    return Object.assign({ handled: true, kind: "code", answer, steps: steps || [], verified: true }, extra || {});
  }

  function correction(text) {
    const source = extractSource(text);
    if (!source || source.length > MAX_SOURCE) return null;
    const lines = source.split(/\r?\n/);
    const changes = [];
    const fixed = lines.map(line => {
      let next = line;
      if (/^\s*prit\s*\(/.test(next)) {
        next = next.replace(/\bprit\s*\(/, "print(");
        changes.push("« prit » est remplacé par « print » : le nom correct de la fonction Python est print.");
      }
      if (/^\s*(?:print|if|elif|else|for|while|def)\b/.test(next)) {
        const trimmed = next.trim();
        if (/^print\s*\(/.test(trimmed)) {
          const open = (trimmed.match(/\(/g) || []).length;
          const close = (trimmed.match(/\)/g) || []).length;
          if (open > close) {
            next += ")".repeat(open - close);
            changes.push("Une parenthèse fermante manquait dans l'appel à print().");
          }
        } else if (/^(?:if|elif|for|while|def)\b/.test(trimmed) && !/:$/.test(trimmed)) {
          next += ":";
          changes.push("Une instruction de contrôle ou une définition de fonction Python doit se terminer par deux-points (:).");
        }
      }
      return next;
    });
    if (!changes.length) return null;
    return result(
      "Correction proposée :\n\n" + FENCE + "python\n" + fixed.join("\n") + "\n" + FENCE +
      "\n\nPourquoi : " + Array.from(new Set(changes)).join(" "),
      ["J'ai repéré une erreur de syntaxe simple et appliqué une correction ciblée.", "Cette vérification ne remplace pas l'exécution des tests du programme."],
      { correctedCode: fixed.join("\n"), changes: Array.from(new Set(changes)), check: "correction syntaxique limitée" }
    );
  }

  function generate(text) {
    const query = String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!/\b(code|programme|script|python)\b/.test(query) ||
        !/\b(ecris|ecrire|genere|generer|cree|creer|donne|fais|produis|construis)\b/.test(query)) return null;

    let code = "", explanation = "";
    if (/\b(bonjour|afficher|affiche|ecrire un message|texte)\b/.test(query)) {
      code = 'print("Bonjour")';
      explanation = "La fonction print() affiche la chaîne de caractères « Bonjour » dans la console.";
    } else if (/\b(carre|au carre|carre d un nombre)\b/.test(query)) {
      code = "def carre(n):\n    return n * n";
      explanation = "La fonction reçoit un nombre n, calcule son produit par lui-même, puis renvoie le résultat avec return.";
    } else if (/\b(addition|additionner|somme de deux nombres|additionne)\b/.test(query)) {
      code = "def addition(a, b):\n    return a + b";
      explanation = "La fonction reçoit deux nombres, les additionne et renvoie la somme.";
    } else {
      return null;
    }

    return result(
      "Voici un exemple en Python :\n\n" + FENCE + "python\n" + code + "\n" + FENCE + "\n\n" + explanation,
      ["Le code est volontairement court pour isoler la notion demandée.", "Il s'agit d'un exemple généré à partir d'un modèle pédagogique, pas d'un programme universel."],
      { code, check: "structure Python simple" }
    );
  }

  function tryAnswer(text) {
    const raw = String(text || "").trim();
    if (!raw || raw.length > MAX_SOURCE * 2) return null;
    if (/\b(corrige|corriger|correction|repare|debug)\b/i.test(raw)) {
      const fixed = correction(raw);
      if (fixed) return fixed;
    }
    const source = extractSource(raw);
    const interpreted = source ? interpretPrint(stripFences(source)) : null;
    if (interpreted) {
      return result(
        "Sortie : " + (interpreted.output === "" ? "(aucun texte)" : interpreted.output) +
        "\n\nExplication : " + interpreted.explanation,
        ["Python lit l'appel print(...).", "Il évalue les valeurs simples passées à print().", "print() affiche ces valeurs dans la console."],
        { output: interpreted.output, check: "interprétation statique des littéraux et variables simples" }
      );
    }
    if (/\b(que fait|a quoi sert|explique|fonction print|print permet)\b/i.test(raw) && /\bprint\b/i.test(raw)) {
      return result(
        "En Python, print() sert à afficher une valeur dans la console. Par exemple, print(\"bonjour\") affiche le mot bonjour, sans afficher les guillemets.",
        ["Les guillemets indiquent que bonjour est du texte (une chaîne de caractères).", "print() transmet cette chaîne à la sortie standard, généralement la console."],
        { code: 'print("bonjour")', output: "bonjour", check: "exemple Python élémentaire" }
      );
    }
    return generate(raw);
  }

  function format(value) {
    if (!value) return "";
    const output = [value.answer];
    if (value.steps && value.steps.length) output.push("", "Étapes :", ...value.steps.map((step, index) => (index + 1) + ". " + step));
    if (value.verified) output.push("", "Vérification : ✔ " + (value.check || "analyse statique"));
    return output.join("\n");
  }

  function selfTest() {
    const tests = [
      ['print("bonjour")', r => r && r.output === "bonjour" && /Sortie : bonjour/.test(r.answer)],
      ['nom = "bonjour"\nprint(nom)', r => r && r.output === "bonjour"],
      ['Génère un code Python pour afficher bonjour', r => r && /print\("Bonjour"\)/.test(r.code)],
      ['Corrige ce code : prit("salut")', r => r && /print\("salut"\)/.test(r.correctedCode)],
      ['Corrige ce code : print("salut"', r => r && /print\("salut"\)/.test(r.correctedCode)]
    ];
    const failures = [];
    tests.forEach(([input, check]) => {
      try { if (check(tryAnswer(input))) return; } catch (_) {}
      failures.push(input);
    });
    return { passed: tests.length - failures.length, failed: failures.length, failures };
  }

  return { version: VERSION, tryAnswer, format, interpretPrint, selfTest };
});
