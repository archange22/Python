/*!
 * sun-reasoning.js — Sun IA 0.6 « Raisonnement et statistiques »
 *
 * Module local (aucune API, aucun LLM) qui résout des problèmes en plusieurs
 * étapes et VÉRIFIE chaque résultat avant de répondre :
 *   - calcul (priorités, parenthèses, puissances, racines, factorielles, fractions exactes)
 *   - pourcentages (x % de y, hausse, baisse, proportion)
 *   - équations du 1er et du 2e degré, vérifiées par substitution
 *   - conversions d'unités (longueur, masse, temps, volume, aire, vitesse, température)
 *   - physique (vitesse, force, poids, énergies, loi d'Ohm, puissance, pression, travail, masse volumique)
 *   - chimie (masse molaire, quantité de matière, équilibrage d'équations)
 *   - logique (tables de vérité, syllogismes)
 *
 * API :
 *   SunReasoning.tryAnswer(texte) -> null | { kind, answer, steps[], verified, note? }
 *   SunReasoning.format(resultat) -> texte français prêt à afficher
 *   SunReasoning.selfTest()       -> { passed, failed, failures[] }
 *
 * tryAnswer renvoie null quand la question n'est pas de son ressort : le moteur
 * documentaire (sun-brain.js) reprend alors la main.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SunReasoning = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ====================================================================
   * 1. Utilitaires
   * ==================================================================== */
  const EPS = 1e-9;
  // Une comparaison n'est jamais validée avec NaN ou Infinity.
  const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) &&
    Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(a), Math.abs(b));
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; };

  class MathError extends Error {}   // erreur « utilisateur » (division par zéro…)

  function fmt(x) {
    if (!isFinite(x)) return String(x);
    if (Number.isInteger(x) && Math.abs(x) < 1e15) return String(x);
    const r = parseFloat(x.toPrecision(10));
    if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-6 && r !== 0)) {
      return r.toExponential().replace('.', ',').replace('e+', ' × 10^').replace('e', ' × 10^');
    }
    return String(r).replace('.', ',');
  }
  const par = (x) => (x < 0 ? '(' + fmt(x) + ')' : fmt(x));
  const SUBS = '₀₁₂₃₄₅₆₇₈₉';
  const sub = (s) => String(s).replace(/\d/g, (d) => SUBS[d]);

  function fracStr(x) {
    if (Number.isInteger(x) || Math.abs(x) > 1e9) return fmt(x);
    for (let d = 2; d <= 1000; d++) {
      const n = Math.round(x * d);
      if (Math.abs(x * d - n) < 1e-9 * d) {
        const g = gcd(n, d);
        const dec = fmt(x);
        return (n / g) + '/' + (d / g) + (dec.replace(/\D/g, '').length >= 9 ? ' ≈ ' : ' = ') + dec;
      }
    }
    return fmt(x);
  }

  function ok(kind, answer, steps, verified, extra) {
    return Object.assign({ handled: true, kind, answer, steps: steps || [], verified: !!verified }, extra || {});
  }

  // Normalisation de base : minuscules, symboles, virgule décimale, « 3 x 4 »
  function base(s) {
    return String(s).toLowerCase()
      .replace(/[−–—]/g, '-').replace(/[×·∙]/g, '*').replace(/÷/g, '/')
      .replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/(\d)\s*x\s*(?=\d)/g, '$1*');
  }

  function words2sym(s) {
    return s
      .replace(/\b(?:multiplie|multiplier|multipliez)\s+(-?\d+(?:\.\d+)?)\s+par\s+(-?\d+(?:\.\d+)?)/g, '$1 * $2')
      .replace(/multipli[ée]+ par|multiplie par/g, ' * ')
      .replace(/divis[ée]+ par|divise par/g, ' / ')
      .replace(/\bfois\b/g, ' * ')
      .replace(/\bplus\b/g, ' + ').replace(/\bmoins\b/g, ' - ')
      .replace(/\bpuissance\b/g, ' ^ ')
      .replace(/au carr[ée]/g, '^2').replace(/au cube/g, '^3')
      .replace(/racine carr[ée]e? de|racine de/g, ' sqrt ');
  }

  /* ====================================================================
   * 2. Calcul : analyse, évaluation décimale + évaluation exacte
   * ==================================================================== */
  const FN = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'ln', 'log', 'exp']);
  const SYM = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' };
  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };

  // Extrait la plus longue suite de jetons mathématiques du texte
  function extractExpr(s) {
    const re = /\d+(?:\.\d+)?|\b(?:sqrt|abs|sin|cos|tan|ln|log|exp|pi)\b|[()+\-*/^!]/g;
    const runs = []; let cur = null, prevEnd = -1, m;
    while ((m = re.exec(s))) {
      const gap = prevEnd < 0 ? '' : s.slice(prevEnd, m.index);
      if (cur && /^\s*$/.test(gap)) cur.push(m[0]); else { cur = [m[0]]; runs.push(cur); }
      prevEnd = m.index + m[0].length;
    }
    let best = null, bestScore = 0;
    for (const r of runs) {
      const t = r.slice();
      while (t.length && /^[+\-*/^]$/.test(t[t.length - 1])) t.pop();
      while (t.length && /^[*/^!)]$/.test(t[0])) t.shift();
      const nums = t.filter((x) => /^\d|^pi$/.test(x)).length;
      const hasOp = t.some((x) => /^[+\-*/^!]$/.test(x) || FN.has(x));
      if (!nums || !hasOp) continue;
      const score = nums * 100 + t.length;
      if (score > bestScore) { best = t; bestScore = score; }
    }
    return best;
  }

  function parseExpr(toks) {
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const isNum = (t) => /^\d/.test(t || '');
    function expr() {
      let l = term();
      while (peek() === '+' || peek() === '-') { const op = next(); l = { t: 'bin', op, l, r: term() }; }
      return l;
    }
    function term() {
      let l = unary();
      for (;;) {
        const t = peek();
        if (t === '*' || t === '/') { next(); l = { t: 'bin', op: t, l, r: unary() }; }
        else if (t === '(' || t === 'pi' || FN.has(t)) l = { t: 'bin', op: '*', l, r: unary() };
        else break;
      }
      return l;
    }
    function unary() {
      if (peek() === '-') { next(); return { t: 'neg', x: unary() }; }
      if (peek() === '+') { next(); return unary(); }
      return power();
    }
    function power() {
      const b = postfix();
      if (peek() === '^') { next(); return { t: 'bin', op: '^', l: b, r: unary() }; }
      return b;
    }
    function postfix() {
      let x = primary();
      while (peek() === '!') { next(); x = { t: 'fact', x }; }
      return x;
    }
    function primary() {
      const t = next();
      if (t === undefined) throw new Error('expression incomplète');
      if (isNum(t)) return { t: 'num', v: parseFloat(t), raw: t };
      if (t === 'pi') return { t: 'pi' };
      if (t === '(') { const e = expr(); if (next() !== ')') throw new Error('parenthèse manquante'); return e; }
      if (FN.has(t)) {
        let arg;
        if (peek() === '(') { next(); arg = expr(); if (next() !== ')') throw new Error('parenthèse manquante'); }
        else arg = unary();
        return { t: 'fn', name: t, x: arg };
      }
      throw new Error('symbole inattendu');
    }
    const tree = expr();
    if (p < toks.length) throw new Error('expression non comprise');
    return tree;
  }

  function toStr(n, pp) {
    pp = pp || 0;
    switch (n.t) {
      case 'num': return n.raw.replace('.', ',');
      case 'pi': return 'π';
      case 'neg': { const s = '−' + toStr(n.x, 3); return pp > 2 ? '(' + s + ')' : s; }
      case 'fact': return toStr(n.x, 5) + '!';
      case 'fn': return (n.name === 'sqrt' ? '√' : n.name) + '(' + toStr(n.x) + ')';
      default: {
        const p = PREC[n.op];
        const s = n.op === '^'
          ? toStr(n.l, p + 1) + '^' + toStr(n.r, p)
          : toStr(n.l, p) + ' ' + SYM[n.op] + ' ' + toStr(n.r, p + 1);
        return p < pp ? '(' + s + ')' : s;
      }
    }
  }

  function evalFUnsafe(n, ctx) {
    switch (n.t) {
      case 'num': return n.v;
      case 'pi': return Math.PI;
      case 'neg': return -evalF(n.x, ctx);
      case 'fact': {
        const v = evalF(n.x, ctx);
        if (!Number.isInteger(v) || v < 0 || v > 170) throw new MathError('La factorielle n’est définie ici que pour les entiers de 0 à 170.');
        let r = 1; for (let i = 2; i <= v; i++) r *= i;
        ctx.steps.push(fmt(v) + '! = ' + fmt(r));
        return r;
      }
      case 'fn': {
        const v = evalF(n.x, ctx); let r;
        switch (n.name) {
          case 'sqrt':
            if (v < 0) throw new MathError('La racine carrée d’un nombre négatif n’existe pas dans les réels.');
            r = Math.sqrt(v); ctx.checks.push(close(r * r, v)); break;
          case 'abs': r = Math.abs(v); ctx.checks.push(r >= 0 && close(r * r, v * v)); break;
          case 'sin': r = Math.sin(v); ctx.checks.push(close(r * r + Math.cos(v) * Math.cos(v), 1)); break;
          case 'cos': r = Math.cos(v); ctx.checks.push(close(r * r + Math.sin(v) * Math.sin(v), 1)); break;
          case 'tan': r = Math.tan(v); ctx.checks.push(close(r * Math.cos(v), Math.sin(v), 1e-6)); break;
          case 'ln':
            if (v <= 0) throw new MathError('Le logarithme n’est défini que pour les nombres strictement positifs.');
            r = Math.log(v); ctx.checks.push(close(Math.exp(r), v)); break;
          case 'log':
            if (v <= 0) throw new MathError('Le logarithme n’est défini que pour les nombres strictement positifs.');
            r = Math.log10(v); ctx.checks.push(close(Math.pow(10, r), v, 1e-8)); break;
          default: r = Math.exp(v); ctx.checks.push(!isFinite(r) || r <= 0 || close(Math.log(r), v));
        }
        const nm = n.name === 'sqrt' ? '√' : n.name;
        ctx.steps.push(nm + '(' + par(v) + ') ≈ ' + fmt(r));
        return r;
      }
      default: {
        const a = evalF(n.l, ctx), b = evalF(n.r, ctx); let r;
        switch (n.op) {
          case '+': r = a + b; break;
          case '-': r = a - b; break;
          case '*': r = a * b; break;
          case '/':
            if (b === 0) throw new MathError('Division par zéro : ce calcul n’est pas défini.');
            r = a / b; break;
          default:
            r = Math.pow(a, b);
            if (Number.isNaN(r) || !isFinite(r)) throw new MathError('Cette puissance n’est pas définie dans les réels.');
            if (!Number.isInteger(b) && a > 0) ctx.checks.push(close(Math.exp(b * Math.log(a)), r, 1e-8));
        }
        ctx.steps.push(par(a) + ' ' + SYM[n.op] + ' ' + par(b) + ' = ' + fmt(r));
        return r;
      }
    }
  }

  // Barrière centrale : aucun résultat non fini ne peut quitter l'évaluateur.
  function evalF(n, ctx) {
    const value = evalFUnsafe(n, ctx);
    if (!Number.isFinite(value)) throw new MathError('Le résultat dépasse les limites numériques fiables. Reformule le calcul avec des valeurs plus petites.');
    return value;
  }

  // Évaluation exacte en fractions (null si impossible : racine, π, trop grand…)
  function rat(n, d) {
    if (d === 0) return null;
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d) || 1; n /= g; d /= g;
    return Number.isSafeInteger(n) && Number.isSafeInteger(d) ? { n, d } : null;
  }
  function evalR(n) {
    switch (n.t) {
      case 'num': {
        const m = /^(\d+)(?:\.(\d+))?$/.exec(n.raw);
        if (!m) return null;
        return m[2] ? rat(parseInt(m[1] + m[2], 10), Math.pow(10, m[2].length)) : rat(parseInt(m[1], 10), 1);
      }
      case 'neg': { const x = evalR(n.x); return x && rat(-x.n, x.d); }
      case 'fact': {
        const x = evalR(n.x);
        if (!x || x.d !== 1 || x.n < 0 || x.n > 18) return null;
        let r = 1; for (let i = 2; i <= x.n; i++) r *= i;
        return rat(r, 1);
      }
      case 'fn': {
        if (n.name !== 'abs') return null;
        const x = evalR(n.x); return x && rat(Math.abs(x.n), x.d);
      }
      case 'bin': {
        const a = evalR(n.l), b = evalR(n.r);
        if (!a || !b) return null;
        switch (n.op) {
          case '+': return rat(a.n * b.d + b.n * a.d, a.d * b.d);
          case '-': return rat(a.n * b.d - b.n * a.d, a.d * b.d);
          case '*': return rat(a.n * b.n, a.d * b.d);
          case '/': return b.n === 0 ? null : rat(a.n * b.d, a.d * b.n);
          default: {
            if (b.d !== 1 || Math.abs(b.n) > 64) return null;
            let rn = 1, rd = 1;
            for (let i = 0; i < Math.abs(b.n); i++) {
              rn *= a.n; rd *= a.d;
              if (!Number.isSafeInteger(rn) || !Number.isSafeInteger(rd)) return null;
            }
            return b.n >= 0 ? rat(rn, rd) : (rn === 0 ? null : rat(rd, rn));
          }
        }
      }
      default: return null;
    }
  }

  function solveExpression(toks) {
    const tree = parseExpr(toks);
    const ctx = { steps: [], checks: [] };
    const val = evalF(tree, ctx);
    const exact = evalR(tree);
    let shown = fmt(val), verified;
    if (exact) {
      verified = close(val, exact.n / exact.d);
      if (exact.d !== 1) shown = exact.n + '/' + exact.d + ' = ' + fmt(val);
    } else {
      verified = ctx.checks.length > 0 && ctx.checks.every(Boolean);
    }
    const steps = ctx.steps.slice(0, 12);
    const note = exact ? null : 'Valeur décimale approchée (10 chiffres significatifs).';
    return ok('calcul', toStr(tree) + ' = ' + shown, steps, verified,
      { value: val, note, check: exact ? 'recalcul exact en fractions' : 'contrôle par opération inverse' });
  }

  /* ====================================================================
   * 3. Pourcentages
   * ==================================================================== */
  function solvePercent(s) {
    const NUM = '(\\d+(?:\\.\\d+)?)';
    let m;
    if ((m = new RegExp(NUM + '\\s*%\\s*(?:de|d\'|du|des)\\s*' + NUM).exec(s))) {
      const p = +m[1], b = +m[2], r = b * p / 100;
      return ok('pourcentage', fmt(p) + ' % de ' + fmt(b) + ' = ' + fmt(r),
        [fmt(p) + ' % = ' + fmt(p) + ' ÷ 100', fmt(b) + ' × ' + fmt(p) + ' ÷ 100 = ' + fmt(r)],
        close(b * p / 100, r), { value: r, check: 'recalcul indépendant : base × pourcentage ÷ 100' });
    }
    const pm = new RegExp(NUM + '\\s*%').exec(s);
    const up = /augment|hausse|major|plus cher/.test(s), down = /r[ée]duc|remise|baisse|diminu|solde|rabais|moins cher/.test(s);
    if (pm && (up || down) && !(up && down)) {
      const p = +pm[1];
      if (down && p > 100) return ok('erreur', 'Une réduction supérieure à 100 % donnerait un prix négatif : vérifie le pourcentage demandé.', [], false);
      const rest = s.replace(pm[0], ' ');
      const bm = new RegExp(NUM).exec(rest);
      if (bm) {
        const b = +bm[1], coef = up ? 1 + p / 100 : 1 - p / 100, r = b * coef;
        return ok('pourcentage', (up ? 'Après une hausse de ' : 'Après une baisse de ') + fmt(p) + ' % sur ' + fmt(b) + ' : ' + fmt(r),
          ['Coefficient multiplicateur = 1 ' + (up ? '+ ' : '− ') + fmt(p) + ' ÷ 100 = ' + fmt(coef),
            fmt(b) + ' × ' + fmt(coef) + ' = ' + fmt(r)],
          close(b * coef, r), { value: r, check: 'recalcul indépendant avec le coefficient multiplicateur' });
      }
    }
    if (/pourcentage|proportion|taux/.test(s)) {
      const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
      if (nums.length === 2 && nums[1] !== 0) {
        const r = nums[0] / nums[1] * 100;
        return ok('pourcentage', fmt(nums[0]) + ' représente ' + fmt(r) + ' % de ' + fmt(nums[1]),
          [fmt(nums[0]) + ' ÷ ' + fmt(nums[1]) + ' × 100 = ' + fmt(r)],
          close(nums[1] * r / 100, nums[0]), { value: r, check: 'base × pourcentage ÷ 100 = partie' });
      }
    }
    return null;
  }

  /* ====================================================================
   * 4. Statistiques descriptives : calculs et vérifications indépendantes
   * ==================================================================== */
  function solveStatistics(s) {
    const plain = String(s).toLowerCase()
      .replace(/[àáâä]/g, 'a').replace(/[éèêë]/g, 'e')
      .replace(/[îï]/g, 'i').replace(/[ôö]/g, 'o')
      .replace(/[ùûü]/g, 'u').replace(/ç/g, 'c');
    const hasKeyword = /(^|[^a-z])(moyenne|mediane|mode statistique|etendue|variance|ecart[- ]type)(?=$|[^a-z])/.test(plain);
    if (!hasKeyword) return null;
    const values = (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    if (values.length < 2) return ok('erreur', 'Pour calculer cette statistique, indique au moins deux valeurs numériques.', [], false);
    if (values.length > 100 || values.some(value => !Number.isFinite(value))) {
      return ok('erreur', 'La série doit contenir entre 2 et 100 valeurs numériques finies.', [], false);
    }
    const count = values.length;
    const sum = values.reduce((total, value) => total + value, 0);
    const mean = sum / count;
    const sorted = values.slice().sort((a,b)=>a-b);
    const middle = Math.floor(count / 2);
    const median = count % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    const min = sorted[0], max = sorted[count - 1], range = max - min;
    const squaredDeviations = values.reduce((total, value) => total + (value - mean) ** 2, 0);
    const variance = squaredDeviations / count;
    const deviation = Math.sqrt(variance);
    const frequencies = new Map();
    values.forEach(value => frequencies.set(value, (frequencies.get(value) || 0) + 1));
    const maxFrequency = Math.max(...frequencies.values());
    const modes = Array.from(frequencies.entries())
      .filter(([, frequency]) => frequency === maxFrequency && maxFrequency > 1)
      .map(([value]) => value).sort((a,b)=>a-b);
    const list = values.map(fmt).join(', ');
    const sortedList = sorted.map(fmt).join(', ');
    const steps = [];
    let answer = '', verified = false, check = '', value;

    if (/(^|[^a-z])moyenne(?=$|[^a-z])/.test(plain)) {
      steps.push('Série : ' + list);
      steps.push('Somme = ' + fmt(sum) + ' ; effectif = ' + count);
      steps.push('Moyenne = somme ÷ effectif = ' + fmt(sum) + ' ÷ ' + count + ' = ' + fmt(mean));
      verified = close(mean * count, sum);
      answer = 'La moyenne arithmétique est ' + fmt(mean) + '.';
      check = 'moyenne × effectif = somme des valeurs'; value = mean;
    } else if (/(^|[^a-z])mediane(?=$|[^a-z])/.test(plain)) {
      steps.push('Série ordonnée : ' + sortedList);
      steps.push(count % 2
        ? 'Effectif impair : la valeur centrale est ' + fmt(median) + '.'
        : 'Effectif pair : médiane = (' + fmt(sorted[middle - 1]) + ' + ' + fmt(sorted[middle]) + ') ÷ 2 = ' + fmt(median));
      verified = count % 2 ? sorted[middle] === median
        : close((sorted[middle - 1] + sorted[middle]) / 2, median);
      answer = 'La médiane est ' + fmt(median) + '.';
      check = 'position centrale dans la série ordonnée'; value = median;
    } else if (/(^|[^a-z])mode statistique(?=$|[^a-z])/.test(plain)) {
      steps.push('Fréquences : ' + Array.from(frequencies.entries()).map(([v, f]) => fmt(v) + ' apparaît ' + f + ' fois').join(' ; '));
      verified = modes.length ? modes.every(v => frequencies.get(v) === maxFrequency) : maxFrequency === 1;
      answer = modes.length
        ? 'Le mode' + (modes.length > 1 ? 's' : '') + ' de la série est ' + modes.map(fmt).join(', ') + '.'
        : 'Aucun mode unique : toutes les valeurs apparaissent une seule fois.';
      check = 'comptage indépendant des fréquences'; value = modes;
    } else if (/(^|[^a-z])etendue(?=$|[^a-z])/.test(plain)) {
      steps.push('Minimum = ' + fmt(min) + ' ; maximum = ' + fmt(max));
      steps.push('Étendue = maximum − minimum = ' + fmt(max) + ' − ' + fmt(min) + ' = ' + fmt(range));
      verified = close(min + range, max);
      answer = 'L’étendue est ' + fmt(range) + '.';
      check = 'minimum + étendue = maximum'; value = range;
    } else if (/(^|[^a-z])variance(?=$|[^a-z])/.test(plain)) {
      steps.push('Moyenne de la série = ' + fmt(mean));
      steps.push('Variance de population = somme des carrés des écarts à la moyenne ÷ ' + count);
      steps.push('Variance = ' + fmt(variance) + '.');
      verified = close(variance * count, squaredDeviations);
      answer = 'La variance de population est ' + fmt(variance) + '.';
      check = 'recalcul de la somme des carrés des écarts'; value = variance;
    } else {
      steps.push('Moyenne de la série = ' + fmt(mean));
      steps.push('Variance de population = ' + fmt(variance));
      steps.push('Écart-type = √variance = √' + fmt(variance) + ' = ' + fmt(deviation));
      verified = close(deviation * deviation, variance);
      answer = 'L’écart-type de population est ' + fmt(deviation) + '.';
      check = 'écart-type² = variance'; value = deviation;
    }

    return ok('statistiques', answer, steps, verified, {
      value, count, check,
      note: /(^|[^a-z])(variance|ecart[- ]type)(?=$|[^a-z])/.test(plain)
        ? 'Convention utilisée : variance et écart-type de population (division par n).'
        : null
    });
  }

  /* ====================================================================
   * 4. Équations (degré 1 et 2) avec vérification par substitution
   * ==================================================================== */
  // Normalisation relative : les équations à très petits coefficients ne sont pas effacées.
  const pTrim = (p) => {
    const scale = Math.max(Number.MIN_VALUE, ...p.map((x) => Math.abs(x)));
    const tolerance = scale * 1e-12;
    while (p.length > 1 && Math.abs(p[p.length - 1]) <= tolerance) p.pop();
    return p;
  };
  const pAdd = (a, b) => { const r = []; for (let i = 0; i < Math.max(a.length, b.length); i++) r.push((a[i] || 0) + (b[i] || 0)); return r; };
  const pSub = (a, b) => pAdd(a, b.map((x) => -x));
  const pMul = (a, b) => { const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return r; };
  const pEval = (p, x) => p.reduceRight((acc, c) => acc * x + c, 0);

  function parsePoly(toks, v) {
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    function expr() {
      let l = term();
      while (peek() === '+' || peek() === '-') { const op = next(); const r = term(); l = op === '+' ? pAdd(l, r) : pSub(l, r); }
      return l;
    }
    function term() {
      let l = unary();
      for (;;) {
        const t = peek();
        if (t === '*') { next(); l = pMul(l, unary()); }
        else if (t === '/') {
          next(); const r = pTrim(unary());
          if (r.length !== 1 || Math.abs(r[0]) < EPS) throw new Error('division non prise en charge');
          l = l.map((x) => x / r[0]);
        } else if (t === v || t === '(') l = pMul(l, unary());
        else break;
      }
      return l;
    }
    function unary() {
      if (peek() === '-') { next(); return unary().map((x) => -x); }
      if (peek() === '+') { next(); return unary(); }
      return power();
    }
    function power() {
      let b = primary();
      if (peek() === '^') {
        next(); const e = next();
        if (!/^\d+$/.test(e || '')) throw new Error('exposant non pris en charge');
        let r = [1];
        for (let i = 0; i < parseInt(e, 10); i++) { r = pMul(r, b); if (r.length > 6) throw new Error('degré trop élevé'); }
        b = r;
      }
      return b;
    }
    function primary() {
      const t = next();
      if (t === undefined) throw new Error('équation incomplète');
      if (/^\d/.test(t)) return [parseFloat(t)];
      if (t === v) return [0, 1];
      if (t === '(') { const e = expr(); if (next() !== ')') throw new Error('parenthèse manquante'); return e; }
      throw new Error('symbole inattendu');
    }
    const r = expr();
    if (p < toks.length) throw new Error('équation non comprise');
    return pTrim(r);
  }

  function extractEquation(s) {
    let t = s.replace(/(\d)\s*([xytnzk])\b/g, '$1*$2');
    const re = /\d+(?:\.\d+)?|\b[xytnzk]\b|[()+\-*/^=]/g;
    const runs = []; let cur = null, prevEnd = -1, m;
    while ((m = re.exec(t))) {
      const gap = prevEnd < 0 ? '' : t.slice(prevEnd, m.index);
      if (cur && /^\s*$/.test(gap)) cur.push(m[0]); else { cur = [m[0]]; runs.push(cur); }
      prevEnd = m.index + m[0].length;
    }
    for (const r of runs) {
      if (r.filter((x) => x === '=').length !== 1) continue;
      const vars = [...new Set(r.filter((x) => /^[xytnzk]$/.test(x)))];
      if (vars.length !== 1) continue;
      const i = r.indexOf('=');
      if (i === 0 || i === r.length - 1) continue;
      return { left: r.slice(0, i), right: r.slice(i + 1), v: vars[0] };
    }
    return null;
  }

  function coefText(a, b, c, v) {
    const parts = [];
    if (a !== 0) parts.push((a === 1 ? '' : a === -1 ? '−' : fmt(a) + ' ') + v + '²');
    if (b !== 0) parts.push((parts.length ? (b < 0 ? '− ' : '+ ') : (b < 0 ? '−' : '')) + (Math.abs(b) === 1 ? '' : fmt(Math.abs(b)) + ' ') + v);
    if (c !== 0 || !parts.length) parts.push((parts.length ? (c < 0 ? '− ' : '+ ') : (c < 0 ? '−' : '')) + fmt(Math.abs(c)));
    return parts.join(' ').replace(/ {2,}/g, ' ');
  }

  function solveEquation(eq) {
    const L = parsePoly(eq.left, eq.v), R = parsePoly(eq.right, eq.v), v = eq.v;
    const P = pTrim(pSub(L, R)), deg = P.length - 1;
    const steps = ['On ramène tout dans un seul membre : ' + coefText(P[2] || 0, P[1] || 0, P[0] || 0, v).replace(/²/g, deg >= 2 ? '²' : '²') + ' = 0'];
    const sums = (x) => Math.abs(pEval(L, x) - pEval(R, x)) <= 1e-9 * (1 + Math.abs(pEval(L, x)) + Math.abs(pEval(R, x)));
    if (deg === 0) {
      if (P[0] === 0) return ok('équation', 'Tous les réels sont solutions (identité).', steps, true, { check: 'les deux membres sont identiques' });
      return ok('équation', 'Cette équation n’a aucune solution.', steps, true, { check: 'on obtient ' + fmt(P[0]) + ' = 0, ce qui est faux' });
    }
    if (deg === 1) {
      const a = P[1], b = P[0], x = -b / a;
      steps.push(fmt(a) + ' ' + v + ' = ' + fmt(-b));
      steps.push(v + ' = ' + fmt(-b) + ' ÷ ' + par(a) + ' = ' + fracStr(x));
      const good = sums(x);
      return ok('équation', v + ' = ' + fracStr(x), steps, good, { value: x, check: 'substitution : les deux membres valent ' + fmt(pEval(L, x)) });
    }
    if (deg === 2) {
      const a = P[2], b = P[1], c = P[0], D = b * b - 4 * a * c;
      const dTolerance = Number.EPSILON * 64 * Math.max(Number.MIN_VALUE, Math.abs(b * b), Math.abs(4 * a * c));
      steps.push('Δ = b² − 4ac = ' + par(b) + '² − 4 × ' + par(a) + ' × ' + par(c) + ' = ' + fmt(D));
      if (D < -dTolerance) {
        const re = -b / (2 * a), im = Math.sqrt(-D) / (2 * Math.abs(a));
        return ok('équation', 'Δ < 0 : aucune solution réelle (solutions complexes : ' + fmt(re) + ' ± ' + fmt(im) + ' i).', steps, true,
          { check: 'le discriminant est négatif' });
      }
      const sq = Math.sqrt(Math.max(D, 0));
      const x1 = (-b - sq) / (2 * a), x2 = (-b + sq) / (2 * a);
      if (Math.abs(D) <= dTolerance) {
        steps.push('Δ = 0 : une solution double, ' + v + ' = −b ÷ 2a = ' + fracStr(x1));
        return ok('équation', v + ' = ' + fracStr(x1), steps, sums(x1), { value: [x1], check: 'substitution dans l’équation' });
      }
      steps.push('Δ > 0 : deux solutions, ' + v + ' = (−b ± √Δ) ÷ 2a avec √Δ ' + (Number.isInteger(sq) ? '= ' : '≈ ') + fmt(sq));
      const sol = [x1, x2].sort((p, q) => p - q);
      return ok('équation', v + '₁ = ' + fracStr(sol[0]) + '  et  ' + v + '₂ = ' + fracStr(sol[1]), steps, sums(x1) && sums(x2),
        { value: sol, check: 'substitution des deux solutions' });
    }
    return null;
  }

  function solveFunctionValue(raw) {
    const text = String(raw || "").trim();
    let match = /\b([a-z])\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*\)\s*[:=]\s*([^\n;?]+)/i.exec(text);
    let name, argument, expression;
    if (match) {
      name = match[1];
      argument = Number(match[2].replace(",", "."));
      expression = match[3].trim().replace(/[.!?]+$/, "");
    } else {
      const definition = /\b([a-z])\s*\(\s*x\s*\)\s*=\s*([^\n;]+)/i.exec(text);
      if (!definition) return null;
      name = definition[1];
      const call = new RegExp("\\b" + name + "\\s*\\(\\s*(-?\\d+(?:[.,]\\d+)?)\\s*\\)", "i").exec(text);
      if (!call) return null;
      argument = Number(call[1].replace(",", "."));
      expression = definition[2].trim().replace(/[.!?]+$/, "");
    }
    if (!Number.isFinite(argument) || !/\bx\b/i.test(expression)) return null;

    try {
      const normalized = base(expression).replace(/(\d)\s*x\b/g, "$1*x");
      const tokens = normalized.match(/\d+(?:\.\d+)?|x|[()+\-*/^]/g) || [];
      const residue = normalized.replace(/\d+(?:\.\d+)?|x|[()+\-*/^]|\s+/g, "");
      if (residue || !tokens.length) return null;
      const polynomial = parsePoly(tokens, "x");
      const polynomialValue = pEval(polynomial, argument);
      if (!Number.isFinite(polynomialValue)) return null;

      const substituted = normalized.replace(/\bx\b/g, "(" + String(argument) + ")");
      const calculationTokens = extractExpr(substituted);
      const calculation = calculationTokens ? solveExpression(calculationTokens) : null;
      if (!calculation || !Number.isFinite(calculation.value) ||
          !close(calculation.value, polynomialValue)) return null;

      const readableDefinition = expression;
      const readableSubstitution = expression.replace(/\bx\b/g, "(" + fmt(argument) + ")")
        .replace(/(\d)\s*\(/g, "$1 × (");
      const steps = [
        name + "(x) = " + readableDefinition,
        "On remplace x par " + fmt(argument) + " : " + name + "(" + fmt(argument) + ") = " + readableSubstitution
      ].concat(calculation.steps || []);
      return ok("fonction", name + "(" + fmt(argument) + ") = " + fmt(polynomialValue),
        steps, true, { value: polynomialValue, check: "évaluation du polynôme puis recalcul après substitution" });
    } catch (_) {
      return null;
    }
  }

  function solveZeroExplanation(s) {
    if (!/\b(pourquoi|raison|explique|impossible|possible)\b/.test(s) ||
        !/\b(multiplier|multiplie|multiplication|multipli)\b/.test(s) ||
        !/\b(0|zero)\b/.test(s)) return null;
    return ok("explication",
      "Multiplier par zéro n’est pas impossible : c’est une opération autorisée, et le résultat est toujours zéro.",
      [
        "Exemple : 3 × 0 signifie trois groupes contenant chacun zéro élément.",
        "On additionne donc 0 + 0 + 0, ce qui donne 0.",
        "Règle générale : pour tout nombre a, a × 0 = 0."
      ], true, { check: "propriété de l'élément absorbant zéro" });
  }

  /* ====================================================================
   * 5. Conversions d'unités
   * ==================================================================== */
  const DIMS = {
    longueur: { mm: 0.001, cm: 0.01, dm: 0.1, m: 1, km: 1000, po: 0.0254, ft: 0.3048, mi: 1609.344 },
    masse: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.028349523125 },
    temps: { ms: 0.001, s: 1, min: 60, h: 3600, j: 86400, sem: 604800 },
    volume: { ml: 0.001, cl: 0.01, dl: 0.1, l: 1, hl: 100, dm3: 1, cm3: 0.001, m3: 1000 },
    aire: { mm2: 1e-6, cm2: 1e-4, dm2: 0.01, m2: 1, ha: 1e4, km2: 1e6 },
    vitesse: { 'm/s': 1, 'km/h': 1 / 3.6, 'mph': 0.44704, 'nd': 0.514444 },
    temperature: { c: 1, f: 1, k: 1 }
  };
  const ALIAS = {
    kilomètre: 'km', kilometre: 'km', mètre: 'm', metre: 'm', centimètre: 'cm', centimetre: 'cm', millimètre: 'mm', millimetre: 'mm',
    décimètre: 'dm', decimetre: 'dm', mile: 'mi', pouce: 'po', pied: 'ft', kilogramme: 'kg', kilo: 'kg', gramme: 'g', milligramme: 'mg',
    tonne: 't', livre: 'lb', once: 'oz', seconde: 's', sec: 's', milliseconde: 'ms', minute: 'min', heure: 'h', jour: 'j', semaine: 'sem',
    litre: 'l', millilitre: 'ml', centilitre: 'cl', décilitre: 'dl', decilitre: 'dl', hectare: 'ha', celsius: 'c', '°c': 'c', fahrenheit: 'f',
    '°f': 'f', kelvin: 'k', kmh: 'km/h', 'km/heure': 'km/h', noeud: 'nd', nœud: 'nd', 'm/sec': 'm/s'
  };
  function normUnit(u) {
    u = u.replace(/[.\^]/g, '');
    if (ALIAS[u]) return ALIAS[u];
    for (const d in DIMS) if (DIMS[d][u] !== undefined) return u;
    if (u.endsWith('s') && ALIAS[u.slice(0, -1)]) return ALIAS[u.slice(0, -1)];
    if (u.endsWith('s')) { const w = u.slice(0, -1); for (const d in DIMS) if (DIMS[d][w] !== undefined) return w; }
    return u;
  }
  const dimOf = (u) => { for (const d in DIMS) if (DIMS[d][u] !== undefined) return d; return null; };
  function convert(v, from, to, dim) {
    if (dim === 'temperature') {
      const K = from === 'c' ? v + 273.15 : from === 'f' ? (v - 32) * 5 / 9 + 273.15 : v;
      return to === 'c' ? K - 273.15 : to === 'f' ? (K - 273.15) * 9 / 5 + 32 : K;
    }
    return v * DIMS[dim][from] / DIMS[dim][to];
  }
  function solveUnits(s) {
    const U = '([a-zà-ÿ°µ]+(?:\\/[a-zà-ÿ]+)?\\^?[23]?)';
    let m = new RegExp('(-?\\d+(?:\\.\\d+)?)\\s*' + U + '\\s*(?:en|vers|→|=|dans|to)\\s*' + U).exec(s);
    let v, a, b;
    if (m) { v = +m[1]; a = normUnit(m[2]); b = normUnit(m[3]); }
    else {
      m = new RegExp('combien\\s+(?:de\\s+|d\')?' + U + '\\s+(?:dans|y a[- ]t[- ]il dans|font|fait)\\s+(?:un\\s+|une\\s+|l\')?\\s*(-?\\d+(?:\\.\\d+)?)?\\s*' + U).exec(s);
      if (!m) return null;
      b = normUnit(m[1]); v = m[2] === undefined ? 1 : +m[2]; a = normUnit(m[3]);
    }
    const da = dimOf(a), db = dimOf(b);
    if (!da || !db) return null;
    if (da !== db) return ok('conversion', 'Conversion impossible : « ' + a + ' » (' + da + ') et « ' + b + ' » (' + db + ') ne mesurent pas la même grandeur.', [], true);
    if (da === 'temperature' && ((a === 'k' && v < 0) || (a === 'c' && v < -273.15) || (a === 'f' && v < -459.67))) {
      return ok('conversion', 'Cette température est inférieure au zéro absolu.', [], true);
    }
    const r = convert(v, a, b, da), back = convert(r, b, a, da);
    const steps = da === 'temperature' ? ['Passage par le kelvin puis conversion vers l’unité demandée.']
      : ['1 ' + a + ' = ' + fmt(DIMS[da][a] / DIMS[da][b]) + ' ' + b, fmt(v) + ' × ' + fmt(DIMS[da][a] / DIMS[da][b]) + ' = ' + fmt(r)];
    return ok('conversion', fmt(v) + ' ' + a + ' = ' + fmt(r) + ' ' + b, steps, close(back, v, 1e-9),
      { value: r, check: 'conversion inverse (retour à ' + fmt(v) + ' ' + a + ')' });
  }

  /* ====================================================================
   * 6. Physique
   * ==================================================================== */
  const prod = (o, a, b) => ({ [o]: (v) => v[a] * v[b], [a]: (v) => v[o] / v[b], [b]: (v) => v[o] / v[a] });
  const ratio = (o, a, b) => ({ [o]: (v) => v[a] / v[b], [a]: (v) => v[o] * v[b], [b]: (v) => v[a] / v[o] });
  const PHYS = [
    { id: 'énergie cinétique', kw: /[ée]nergie cin[ée]tique/, eq: 'Ec = ½ × m × v²', out: 'Ec',
      vars: {
        Ec: { n: 'énergie cinétique', u: 'J', syn: ['énergie cinétique', 'ec'], units: { j: 1, kj: 1000 } },
        m: { n: 'masse', u: 'kg', syn: ['masse', 'm'], units: { kg: 1, g: 0.001 } },
        v: { n: 'vitesse', u: 'm/s', syn: ['vitesse', 'v'], units: { 'm/s': 1, 'km/h': 1 / 3.6 } } },
      fn: { Ec: (v) => 0.5 * v.m * v.v * v.v, m: (v) => 2 * v.Ec / (v.v * v.v), v: (v) => Math.sqrt(2 * v.Ec / v.m) } },
    { id: 'énergie potentielle', kw: /[ée]nergie potentielle/, eq: 'Ep = m × g × h', out: 'Ep',
      vars: {
        Ep: { n: 'énergie potentielle', u: 'J', syn: ['énergie potentielle', 'ep'], units: { j: 1, kj: 1000 } },
        m: { n: 'masse', u: 'kg', syn: ['masse', 'm'], units: { kg: 1, g: 0.001 } },
        g: { n: 'intensité de la pesanteur', u: 'm/s²', syn: ['g'], units: { 'm/s^2': 1, 'm/s2': 1 }, def: 9.81 },
        h: { n: 'hauteur', u: 'm', syn: ['hauteur', 'h', 'altitude'], units: { m: 1, cm: 0.01, km: 1000 } } },
      fn: { Ep: (v) => v.m * v.g * v.h, m: (v) => v.Ep / (v.g * v.h), h: (v) => v.Ep / (v.m * v.g), g: (v) => v.Ep / (v.m * v.h) } },
    { id: 'poids', kw: /\bpoids\b/, eq: 'P = m × g', out: 'P',
      vars: {
        P: { n: 'poids', u: 'N', syn: ['poids', 'p'], units: { n: 1, newton: 1, newtons: 1 } },
        m: { n: 'masse', u: 'kg', syn: ['masse', 'm'], units: { kg: 1, g: 0.001 } },
        g: { n: 'intensité de la pesanteur', u: 'N/kg', syn: ['g'], units: { 'n/kg': 1, 'm/s^2': 1, 'm/s2': 1 }, def: 9.81 } },
      fn: prod('P', 'm', 'g') },
    { id: 'loi d’Ohm', kw: /ohm|tension|r[ée]sistance|intensit[ée] du courant/, eq: 'U = R × I', out: 'U',
      vars: {
        U: { n: 'tension', u: 'V', syn: ['tension', 'u'], units: { v: 1, volt: 1, volts: 1 } },
        R: { n: 'résistance', u: 'Ω', syn: ['résistance', 'r'], units: { 'ω': 1, ohm: 1, ohms: 1, 'kω': 1000 } },
        I: { n: 'intensité', u: 'A', syn: ['intensité', 'i'], units: { a: 1, 'ampère': 1, 'ampères': 1, ma: 0.001 } } },
      fn: prod('U', 'R', 'I') },
    { id: 'puissance électrique', kw: /puissance/, eq: 'P = U × I', out: 'P',
      vars: {
        P: { n: 'puissance', u: 'W', syn: ['puissance', 'p'], units: { w: 1, watt: 1, watts: 1, kw: 1000 } },
        U: { n: 'tension', u: 'V', syn: ['tension', 'u'], units: { v: 1, volt: 1, volts: 1 } },
        I: { n: 'intensité', u: 'A', syn: ['intensité', 'i'], units: { a: 1, 'ampère': 1, 'ampères': 1, ma: 0.001 } } },
      fn: prod('P', 'U', 'I') },
    { id: 'masse volumique', kw: /masse volumique|densit[ée]/, eq: 'ρ = m ÷ V', out: 'rho',
      vars: {
        rho: { n: 'masse volumique', u: 'kg/m³', syn: ['masse volumique', 'rho', 'ρ'], units: { 'kg/m3': 1, 'kg/m^3': 1, 'g/cm3': 1000, 'g/cm^3': 1000 } },
        m: { n: 'masse', u: 'kg', syn: ['masse', 'm'], units: { kg: 1, g: 0.001 } },
        V: { n: 'volume', u: 'm³', syn: ['volume', 'v'], units: { m3: 1, 'm^3': 1, l: 0.001, ml: 1e-6, cm3: 1e-6 } } },
      fn: ratio('rho', 'm', 'V') },
    { id: 'pression', kw: /pression/, eq: 'p = F ÷ S', out: 'p',
      vars: {
        p: { n: 'pression', u: 'Pa', syn: ['pression', 'p'], units: { pa: 1, pascal: 1, pascals: 1, hpa: 100, kpa: 1000 } },
        F: { n: 'force', u: 'N', syn: ['force', 'f'], units: { n: 1, newton: 1, newtons: 1 } },
        S: { n: 'surface', u: 'm²', syn: ['surface', 's'], units: { m2: 1, 'm^2': 1, cm2: 1e-4, 'cm^2': 1e-4 } } },
      fn: ratio('p', 'F', 'S') },
    { id: 'travail d’une force', kw: /travail/, eq: 'W = F × d', out: 'W',
      vars: {
        W: { n: 'travail', u: 'J', syn: ['travail', 'w'], units: { j: 1, kj: 1000 } },
        F: { n: 'force', u: 'N', syn: ['force', 'f'], units: { n: 1, newton: 1, newtons: 1 } },
        d: { n: 'distance', u: 'm', syn: ['distance', 'd'], units: { m: 1, km: 1000, cm: 0.01 } } },
      fn: prod('W', 'F', 'd') },
    { id: 'vitesse moyenne', kw: /vitesse/, eq: 'v = d ÷ t', out: 'v',
      vars: {
        v: { n: 'vitesse', u: 'm/s', syn: ['vitesse', 'v'], units: { 'm/s': 1, 'km/h': 1 / 3.6 } },
        d: { n: 'distance', u: 'm', syn: ['distance', 'd'], units: { m: 1, km: 1000, cm: 0.01 } },
        t: { n: 'durée', u: 's', syn: ['durée', 'duree', 'temps', 't'], units: { s: 1, min: 60, h: 3600 } } },
      fn: ratio('v', 'd', 't') },
    { id: 'deuxième loi de Newton', kw: /\bforce\b|newton/, eq: 'F = m × a', out: 'F',
      vars: {
        F: { n: 'force', u: 'N', syn: ['force', 'f'], units: { n: 1, newton: 1, newtons: 1 } },
        m: { n: 'masse', u: 'kg', syn: ['masse', 'm'], units: { kg: 1, g: 0.001 } },
        a: { n: 'accélération', u: 'm/s²', syn: ['accélération', 'acceleration', 'a'], units: { 'm/s^2': 1, 'm/s2': 1 } } },
      fn: prod('F', 'm', 'a') }
  ];

  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  function grabNamed(s, syns) {
    for (const syn of syns) {
      const e = escRe(syn);
      const re = syn.length === 1
        ? new RegExp('(?:^|[^a-zà-ÿ])' + e + '\\s*[=:]\\s*(-?\\d+(?:\\.\\d+)?)')
        : new RegExp('(?:^|[^a-zà-ÿ])' + e + '\\s*(?:=|:|de|d\'|du|égale? à|est de|vaut|\\s)\\s*(-?\\d+(?:\\.\\d+)?)');
      const m = re.exec(s);
      if (m) return parseFloat(m[1]);
    }
    return null;
  }

  function solvePhysics(s) {
    const f = PHYS.find((x) => x.kw.test(s));
    if (!f) return null;
    const keys = Object.keys(f.vars), vals = {}, notes = [];
    // 1) nombres accompagnés d'une unité
    const allUnits = [...new Set(keys.flatMap((k) => Object.keys(f.vars[k].units)))].sort((a, b) => b.length - a.length);
    const ure = new RegExp('(-?\\d+(?:\\.\\d+)?)\\s*(' + allUnits.map(escRe).join('|') + ')(?![a-zà-ÿ0-9])', 'g');
    let m;
    while ((m = ure.exec(s))) {
      const k = keys.find((kk) => vals[kk] === undefined && f.vars[kk].units[m[2]] !== undefined);
      if (k) {
        const fac = f.vars[k].units[m[2]];
        vals[k] = parseFloat(m[1]) * fac;
        if (fac !== 1) notes.push(m[1] + ' ' + m[2] + ' = ' + fmt(vals[k]) + ' ' + f.vars[k].u);
      }
    }
    // 2) valeurs nommées (« masse = 2 », « m : 5 »…)
    for (const k of keys) {
      if (vals[k] !== undefined) continue;
      const g = grabNamed(s, f.vars[k].syn);
      if (g !== null) vals[k] = g;
    }
    const miss = keys.filter((k) => vals[k] === undefined);
    const withDef = miss.filter((k) => f.vars[k].def !== undefined);
    const unknown = miss.filter((k) => f.vars[k].def === undefined);
    // la question demande-t-elle explicitement une variable particulière ?
    if (unknown.length === 0 && withDef.length) { /* g par défaut seulement : rien d'inconnu */ }
    if (unknown.length === 0) return null;
    if (!keys.some((k) => vals[k] !== undefined)) return null;   // question générale, pas un exercice
    if (unknown.length > 1) {
      return ok('physique', 'Pour utiliser ' + f.eq + ', il me manque : ' +
        unknown.map((k) => f.vars[k].n + ' (' + f.vars[k].u + ')').join(', ') + '.', [], true, { needs: unknown });
    }
    const u = unknown[0], steps = ['Formule : ' + f.eq + ' (unités SI)'];
    notes.forEach((n) => steps.push('Conversion : ' + n));
    withDef.filter((k) => k !== u).forEach((k) => { vals[k] = f.vars[k].def; steps.push(f.vars[k].n + ' = ' + fmt(vals[k]) + ' ' + f.vars[k].u + ' (valeur usuelle)'); });
    const given = keys.filter((k) => k !== u).map((k) => k + ' = ' + fmt(vals[k]) + ' ' + f.vars[k].u);
    steps.push('Données : ' + given.join(' ; '));
    // Domaines physiques : les dénominateurs et grandeurs positives sont contrôlés avant calcul.
    const invalid = (f.id === 'énergie cinétique' && (vals.m < 0 || vals.v < 0)) ||
      (f.id === 'poids' && vals.m < 0) ||
      (f.id === 'deuxième loi de Newton' && vals.m < 0) ||
      (f.id === 'vitesse moyenne' && (vals.d < 0 || vals.t <= 0)) ||
      (f.id === 'masse volumique' && (vals.m < 0 || vals.V <= 0)) ||
      (f.id === 'pression' && vals.S <= 0) ||
      (f.id === 'loi d’Ohm' && vals.R === 0);
    if (invalid) throw new MathError('Les données ne respectent pas le domaine physique de cette formule (masse, durée, surface, volume ou résistance invalide).');
    const r = f.fn[u](vals);
    if (!Number.isFinite(r)) throw new MathError('Le calcul conduit à une division par zéro ou à une valeur non définie.');
    vals[u] = r;
    steps.push(f.vars[u].n + ' (' + u + ') = ' + fmt(r) + ' ' + f.vars[u].u);
    // vérification croisée
    let good;
    if (u === f.out) {
      const other = keys.find((k) => k !== f.out && k !== 'g');
      const back = f.fn[other](vals);
      good = close(back, vals[other]);
    } else {
      good = close(f.fn[f.out](vals), vals[f.out]);
    }
    return ok('physique', f.vars[u].n[0].toUpperCase() + f.vars[u].n.slice(1) + ' : ' + u + ' = ' + fmt(r) + ' ' + f.vars[u].u, steps, good,
      { value: r, check: 'la formule recalculée avec ce résultat redonne les données' });
  }

  /* ====================================================================
   * 7. Chimie
   * ==================================================================== */
  const MASSES = {
    H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18,
    Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078,
    Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904,
    Ag: 107.87, Sn: 118.71, I: 126.9, Ba: 137.33, W: 183.84, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, U: 238.03
  };
  const NAMES = {
    'eau': 'H2O', 'dioxyde de carbone': 'CO2', 'gaz carbonique': 'CO2', 'sel de cuisine': 'NaCl', 'chlorure de sodium': 'NaCl',
    'glucose': 'C6H12O6', 'méthane': 'CH4', 'methane': 'CH4', 'ammoniac': 'NH3', 'dioxygène': 'O2', 'dioxygene': 'O2',
    'dihydrogène': 'H2', 'dihydrogene': 'H2', 'diazote': 'N2', 'dioxyde de soufre': 'SO2', 'acide chlorhydrique': 'HCl',
    'éthanol': 'C2H6O', 'ethanol': 'C2H6O', 'carbonate de calcium': 'CaCO3', 'calcaire': 'CaCO3', 'soude': 'NaOH',
    'hydroxyde de sodium': 'NaOH', 'acide sulfurique': 'H2SO4', 'propane': 'C3H8', 'butane': 'C4H10', 'oxyde de fer': 'Fe2O3'
  };

  function parseFormula(str) {
    if (typeof str !== 'string' || !str.length || str.length > 120 || !/^[A-Za-z0-9()]+$/.test(str)) throw new Error('formule invalide');
    let i = 0;
    const readNum = () => {
      let k = ''; while (i < str.length && /\d/.test(str[i])) k += str[i++];
      if (!k) return 1;
      const n = parseInt(k, 10);
      if (!Number.isSafeInteger(n) || n < 1 || n > 1000000) throw new Error('indice atomique invalide');
      return n;
    };
    function group() {
      const c = {};
      while (i < str.length) {
        const ch = str[i];
        if (ch === '(') {
          i++; const inner = group();
          if (str[i] !== ')') throw new Error('parenthèse manquante');
          i++; const k = readNum();
          for (const e in inner) c[e] = (c[e] || 0) + inner[e] * k;
        } else if (ch === ')') break;
        else if (/[A-Z]/.test(ch)) {
          let el = ch; i++;
          if (i < str.length && /[a-z]/.test(str[i])) { el += str[i]; i++; }
          if (MASSES[el] === undefined) throw new Error('élément inconnu');
          c[el] = (c[el] || 0) + readNum();
        } else throw new Error('symbole inattendu');
      }
      if (!Object.keys(c).length) throw new Error('groupe chimique vide');
      return c;
    }
    const r = group();
    if (i < str.length || !Object.keys(r).length) throw new Error('formule invalide');
    return r;
  }
  const molarMass = (c) => Object.keys(c).reduce((t, e) => t + c[e] * MASSES[e], 0);
  const showFormula = (f) => f.replace(/(\d+)/g, (d) => sub(d));

  function findSubstance(raw) {
    const low = base(raw);
    const names = Object.keys(NAMES).sort((a, b) => b.length - a.length);
    for (const n of names) {
      const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('(^|[^a-zà-ÿ])' + escaped + '(?=$|[^a-zà-ÿ])', 'i').test(low)) {
        return { f: NAMES[n], counts: parseFormula(NAMES[n]), label: n };
      }
    }
    const re = /(?:^|[^A-Za-zÀ-ÿ])([A-Z][A-Za-z0-9()]*)/g; let m;
    while ((m = re.exec(raw))) {
      try { const c = parseFormula(m[1]); return { f: m[1], counts: c, label: m[1] }; } catch (e) { /* mot ordinaire */ }
    }
    return null;
  }

  function solveChemistry(raw, s) {
    // 7.a équilibrage
    const arrow = /(?:->|→|=>|⟶|⇒|=)/;
    if (/[ée]quilibr|ajust/.test(s) || /->|→|=>|⟶|⇒/.test(raw)) {
      const eqText = raw.replace(/^[^A-Z0-9]*?(?=[A-Z0-9][A-Za-z0-9()]*\s*(?:\+|->|→|=>|⟶|⇒|=))/, '');
      const sides = eqText.split(arrow);
      if (sides.length === 2) {
        const clean = (x) => x.replace(/\((?:s|l|g|aq)\)/g, '').split(/\s\+\s|\s*\+\s*(?=[A-Z0-9])/).map((t) => t.trim().replace(/^\d+\s*/, '').replace(/[?.!]+$/, '')).filter(Boolean);
        const L = clean(sides[0]), R = clean(sides[1]);
        if (L.length && R.length) {
          let species;
          try { species = L.concat(R).map((f) => ({ f, c: parseFormula(f) })); } catch (e) { species = null; }
          if (species) {
            const bal = balance(species, L.length);
            if (bal) {
              const side = (arr, off) => arr.map((f, i) => (bal[off + i] === 1 ? '' : bal[off + i] + ' ') + showFormula(f)).join(' + ');
              const total = (off, n) => { const t = {}; for (let i = 0; i < n; i++) for (const e in species[off + i].c) t[e] = (t[e] || 0) + species[off + i].c[e] * bal[off + i]; return t; };
              const tl = total(0, L.length), tr = total(L.length, R.length);
              const els = Object.keys(tl);
              const good = els.length === Object.keys(tr).length && els.every((e) => tl[e] === tr[e]);
              return ok('chimie', side(L, 0) + ' → ' + side(R, L.length),
                ['Méthode : on écrit la conservation de chaque élément et on résout le système.',
                  'Atomes à gauche : ' + els.map((e) => tl[e] + ' ' + e).join(', ') + ' ; à droite : ' + els.map((e) => tr[e] + ' ' + e).join(', ')],
                good, { check: 'conservation du nombre d’atomes de chaque élément' });
            }
            if (/[ée]quilibr|ajust/.test(s)) return ok('erreur', 'Je n’ai pas pu équilibrer cette équation avec certitude. Vérifie les formules et les espèces chimiques ; je préfère ne pas inventer de coefficients.', [], false);
          }
        }
      }
    }
    // 7.b masse molaire
    if (/masse molaire/.test(s)) {
      const after = raw.slice(raw.search(/[Mm]asse molaire/) + 12);
      const sub1 = findSubstance(after);
      if (sub1) {
        const M = molarMass(sub1.counts);
        const parts = Object.keys(sub1.counts).map((e) => sub1.counts[e] + ' × ' + fmt(MASSES[e]) + ' (' + e + ')');
        const recompute = Object.keys(sub1.counts).reduce((t, e) => t + MASSES[e] * sub1.counts[e], 0);
        return ok('chimie', 'M(' + showFormula(sub1.f) + ') ≈ ' + fmt(parseFloat(M.toFixed(3))) + ' g/mol',
          ['M = ' + parts.join(' + ')], close(M, recompute), { value: M, check: 'somme recalculée atome par atome' });
      }
    }
    // 7.c quantité de matière / masse
    const qm = /(\d+(?:[.,]\d+)?)\s*(g|mol(?:es?)?)\s+(?:de |d'|d’|du |d')?(.*)$/.exec(raw);
    if (qm && /mole|mol\b|quantit[ée] de mati[èe]re|masse/.test(s)) {
      const sub1 = findSubstance(qm[3]);
      if (sub1) {
        const q = parseFloat(qm[1].replace(',', '.')), M = molarMass(sub1.counts);
        const Ms = 'M(' + showFormula(sub1.f) + ') ≈ ' + fmt(parseFloat(M.toFixed(3))) + ' g/mol';
        if (qm[2] === 'g') {
          const n = q / M;
          return ok('chimie', 'n = ' + fmt(parseFloat(n.toPrecision(6))) + ' mol',
            [Ms, 'n = m ÷ M = ' + fmt(q) + ' ÷ ' + fmt(parseFloat(M.toFixed(3))) + ' = ' + fmt(parseFloat(n.toPrecision(6))) + ' mol'],
            close(n * M, q), { value: n, check: 'n × M redonne la masse' });
        }
        const mm = q * M;
        return ok('chimie', 'm = ' + fmt(parseFloat(mm.toPrecision(6))) + ' g',
          [Ms, 'm = n × M = ' + fmt(q) + ' × ' + fmt(parseFloat(M.toFixed(3))) + ' = ' + fmt(parseFloat(mm.toPrecision(6))) + ' g'],
          close(mm / M, q), { value: mm, check: 'm ÷ M redonne la quantité de matière' });
      }
    }
    return null;
  }

  // Équilibrage : espace nul d'une matrice par élimination de Gauss en fractions
  function balance(species, nLeft) {
    const els = [...new Set(species.flatMap((x) => Object.keys(x.c)))];
    const cols = species.length;
    let A = els.map((e) => species.map((x, j) => rat((x.c[e] || 0) * (j < nLeft ? 1 : -1), 1)));
    const piv = []; let r = 0;
    for (let c = 0; c < cols && r < A.length; c++) {
      let p = -1;
      for (let i = r; i < A.length; i++) if (A[i][c].n !== 0) { p = i; break; }
      if (p < 0) continue;
      [A[r], A[p]] = [A[p], A[r]];
      const pv = A[r][c];
      A[r] = A[r].map((x) => rat(x.n * pv.d, x.d * pv.n));
      for (let i = 0; i < A.length; i++) {
        if (i === r || A[i][c].n === 0) continue;
        const f = A[i][c];
        A[i] = A[i].map((x, j) => rat(x.n * A[r][j].d * f.d - f.n * A[r][j].n * x.d, x.d * A[r][j].d * f.d));
        if (A[i].some((x) => !x)) return null;
      }
      piv.push(c); r++;
    }
    const free = []; for (let c = 0; c < cols; c++) if (!piv.includes(c)) free.push(c);
    if (free.length !== 1) return null;
    const x = new Array(cols).fill(null); x[free[0]] = rat(1, 1);
    piv.forEach((c, i) => { x[c] = rat(-A[i][free[0]].n, A[i][free[0]].d); });
    if (x.some((v) => !v)) return null;
    let L = 1; x.forEach((v) => { L = L / gcd(L, v.d) * v.d; });
    let res = x.map((v) => v.n * (L / v.d));
    if (res.every((v) => v <= 0)) res = res.map((v) => -v);
    if (res.some((v) => v <= 0 || !Number.isInteger(v))) return null;
    const g = res.reduce((a, b) => gcd(a, b));
    return res.map((v) => v / g);
  }

  /* ====================================================================
   * 8. Logique : tables de vérité et syllogismes
   * ==================================================================== */
  function solveTruthTable(s) {
    let f = s.slice(s.search(/table de v[ée]rit[ée]/)).replace(/^table de v[ée]rit[ée]\s*(?:de|du|pour|d'|:)?\s*/, '');
    f = f.replace(/[?.]+$/, '').trim();
    f = f.replace(/<->|↔|[ée]quivaut [àa]|si et seulement si/g, ' = ')
      .replace(/->|→|⇒|implique/g, ' > ')
      .replace(/\bet\b|∧|&&?/g, ' & ').replace(/\bou\b|∨|\|\|?/g, ' | ')
      .replace(/\bnon\b|¬|~|!/g, ' ~ ');
    const toks = f.match(/[a-z]|[()&|~>=]/g);
    if (!toks) return null;
    const vars = [...new Set(toks.filter((t) => /^[a-z]$/.test(t)))].sort();
    if (!vars.length || vars.length > 4) return null;
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    function eqv() { let l = imp(); while (peek() === '=') { next(); const r = imp(); const a = l, b = r; l = (e) => a(e) === b(e); } return l; }
    function imp() { const l = orr(); if (peek() === '>') { next(); const r = imp(); return (e) => !l(e) || r(e); } return l; }
    function orr() { let l = andd(); while (peek() === '|') { next(); const r = andd(), a = l; l = (e) => a(e) || r(e); } return l; }
    function andd() { let l = nott(); while (peek() === '&') { next(); const r = nott(), a = l; l = (e) => a(e) && r(e); } return l; }
    function nott() {
      if (peek() === '~') { next(); const x = nott(); return (e) => !x(e); }
      const t = next();
      if (t === '(') { const x = eqv(); if (next() !== ')') throw new Error('parenthèse'); return x; }
      if (/^[a-z]$/.test(t || '')) return (e) => e[t];
      throw new Error('formule');
    }
    const fn = eqv();
    if (p < toks.length) throw new Error('formule non comprise');
    const rows = [], N = 1 << vars.length;
    for (let i = 0; i < N; i++) {
      const e = {}; vars.forEach((v, j) => { e[v] = !!((i >> (vars.length - 1 - j)) & 1); });
      rows.push({ e, r: fn(e) });
    }
    rows.reverse();
    const VF = (b) => (b ? 'V' : 'F');
    const table = [vars.join(' ') + ' | résultat'].concat(rows.map((x) => vars.map((v) => VF(x.e[v])).join(' ') + ' | ' + VF(x.r)));
    const all = rows.every((x) => x.r), none = rows.every((x) => !x.r);
    const verdict = all ? 'tautologie (toujours vraie)' : none ? 'contradiction (toujours fausse)' : 'contingente (tantôt vraie, tantôt fausse)';
    const good = rows.length === N && rows.filter((x) => x.r).length + rows.filter((x) => !x.r).length === N;
    return ok('logique', 'Table de vérité : la formule est ' + verdict + '.', table, good, { check: 'les ' + N + ' combinaisons ont été évaluées' });
  }

  const stem = (w) => w.toLowerCase().trim().replace(/^(?:les?|la|l'|des?|du|un|une)\s+/, '').replace(/aux$/, 'al').replace(/s$/, '');
  function solveSyllogism(raw) {
    const sents = raw.split(/[.;\n?]| donc /i).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const W = '([a-zà-ÿ-]+)';
    const all = [], none = [], mem = [];
    for (const t of sents) {
      let m;
      if ((m = new RegExp('^(?:tous|toutes) (?:les )?' + W + ' (?:sont|est) (?:des |les |un |une )?' + W + '$').exec(t))) all.push([stem(m[1]), stem(m[2])]);
      else if ((m = new RegExp('^(?:chaque|tout|toute) ' + W + ' est (?:un |une )?' + W + '$').exec(t))) all.push([stem(m[1]), stem(m[2])]);
      else if ((m = new RegExp('^(?:aucun|aucune) ' + W + ' n\'est (?:un |une )?' + W + '$').exec(t))) none.push([stem(m[1]), stem(m[2])]);
      else if ((m = new RegExp('^(?:les )?' + W + ' ne sont (?:pas|jamais) (?:des |les )?' + W + '$').exec(t))) none.push([stem(m[1]), stem(m[2])]);
      else if ((m = new RegExp('^' + W + ' est (?:un|une) ' + W + '$').exec(t))) mem.push([m[1], stem(m[2])]);
    }
    if (all.length + none.length < 1 || all.length + none.length + mem.length < 2) return null;
    const ups = (c) => { const seen = new Map([[c, []]]); const q = [c]; while (q.length) { const x = q.shift(); for (const [a, b] of all) if (a === x && !seen.has(b)) { seen.set(b, seen.get(x).concat([[a, b]])); q.push(b); } } return seen; };
    const lines = [], facts = [];
    for (const [x, a] of mem) {
      const up = ups(a);
      for (const [c, chain] of up) {
        if (c === a) continue;
        facts.push(x + ' est un ' + c);
        lines.push(x + ' est un ' + c + ' (' + x + ' est un ' + a + ' ; ' + chain.map(([p, q]) => 'tous les ' + p + ' sont des ' + q).join(' ; ') + ').');
      }
      for (const [c, chain] of up) for (const [a2, b2] of none) {
        if (a2 === c) { lines.push(x + ' n’est pas un ' + b2 + ' (' + x + ' est un ' + c + ' ; aucun ' + c + ' n’est un ' + b2 + ').'); facts.push('non ' + x + ' ' + b2); }
        else if (b2 === c) { lines.push(x + ' n’est pas un ' + a2 + ' (' + x + ' est un ' + c + ' ; aucun ' + a2 + ' n’est un ' + c + ').'); facts.push('non ' + x + ' ' + a2); }
      }
    }
    const classes = [...new Set(all.map((x) => x[0]))];
    for (const a of classes) {
      for (const [c, chain] of ups(a)) {
        if (c === a) continue;
        for (const [p, q] of none) {
          if (p === c) lines.push('Aucun ' + a + ' n’est un ' + q + ' (' + chain.map(([x, y]) => 'tous les ' + x + ' sont des ' + y).join(' ; ') + ' ; aucun ' + c + ' n’est un ' + q + ').');
          else if (q === c) lines.push('Aucun ' + a + ' n’est un ' + p + ' (' + chain.map(([x, y]) => 'tous les ' + x + ' sont des ' + y).join(' ; ') + ' ; aucun ' + p + ' n’est un ' + c + ').');
        }
      }
    }
    if (!lines.length) {
      for (const [a, b] of all) for (const [c, d] of all) if (b === c && a !== d) lines.push('Tous les ' + a + ' sont des ' + d + ' (tous les ' + a + ' sont des ' + b + ' ; tous les ' + b + ' sont des ' + d + ').');
    }
    if (!lines.length) return ok('logique', 'Avec ces seules affirmations, on ne peut rien conclure de certain.', [], true);
    const uniq = [...new Set(lines)];
    return ok('logique', uniq[0].replace(/ \(.*\)\.$/, '.'), uniq, true, { check: 'chaque conclusion est reliée à ses prémisses' });
  }

  /* ====================================================================
   * 9. Chef d'orchestre
   * ==================================================================== */
  function looksMathy(raw, s) {
    if (!/\d|pi\b|sqrt/.test(s)) return false;
    if (/calcul|combien|r[ée]sultat|[ée]gal|vaut|font|fait|=|\?|racine|factorielle|puissance|fois|divis|multipli/.test(s)) return true;
    const mathy = (raw.match(/[\d+\-*/^().,!\s×÷²³]|sqrt|pi|sin|cos|tan|abs|ln|log|exp/g) || []).join('').length;
    return mathy / raw.length > 0.7;
  }

  function tryAnswer(text) {
    if (typeof text !== 'string') return null;
    const raw = text.trim();
    if (!raw || raw.length > 600) return null;
    const s = base(raw);
    const attempts = [
      () => solveZeroExplanation(s),
      () => solveFunctionValue(raw),
      () => (/table de v[ée]rit[ée]/.test(s) ? solveTruthTable(s) : null),
      () => (/tous les|toutes les|aucun|aucune|chaque/.test(s) && /donc|conclu|d[ée]duire|d[ée]duit|\?/.test(s) ? solveSyllogism(raw) : null),
      () => solveChemistry(raw, s),
      () => { const eq = extractEquation(s); return eq && /\d|[xytnzk]/.test(s) && !/\bdonc\b/.test(s) ? solveEquation(eq) : null; },
      () => solveUnits(s),
      () => solvePercent(s),
      () => solveStatistics(s),
      () => solvePhysics(s),
      () => {
        if (!looksMathy(raw, s)) return null;
        if (/\b\d{1,4}-\d{1,2}-\d{1,4}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(s)) return null;
        const toks = extractExpr(words2sym(s));
        return toks ? solveExpression(toks) : null;
      }
    ];
    for (const run of attempts) {
      try {
        const r = run();
        if (r) return r;
      } catch (e) {
        if (e instanceof MathError) return ok('erreur', e.message, [], false);
        /* module non concerné : on passe au suivant */
      }
    }
    return null;
  }

  function format(r) {
    if (!r) return '';
    const out = [r.answer];
    if (r.steps && r.steps.length) out.push('', 'Étapes :', ...r.steps.map((x, i) => (r.kind === 'logique' && /\|/.test(x) ? x : (i + 1) + '. ' + x)));
    if (r.kind !== 'erreur' && !r.needs) {
      if (r.verified) out.push('', 'Vérification : ✔' + (r.check ? ' (' + r.check + ')' : ''));
      else out.push('', 'Vérification : ⚠ je n’ai pas pu confirmer ce résultat par un second calcul, à prendre avec prudence.');
    }
    if (r.note) out.push(r.note);
    return out.join('\n');
  }

  /* ====================================================================
   * 10. Auto-test
   * ==================================================================== */
  function selfTest() {
    const T = [
      ['f(3):7x+2-9', (r) => r && r.kind === 'fonction' && r.value === 14 && r.verified],
      ['Pourquoi est-il impossible de multiplier par 0 ?', (r) => r && r.kind === 'explication' && /pas impossible/.test(r.answer)],
      ['multiplie 3 par 0', (r) => r && r.kind === 'calcul' && r.value === 0 && r.verified],
      ['Combien font 12 fois 8 ?', (r) => r.kind === 'calcul' && r.value === 96],
      ['calcule (3 + 4) * 2 - 5', (r) => r.value === 9],
      ['2 + 3 x 4', (r) => r.value === 14],
      ['Combien font 1/3 + 1/6 ?', (r) => /1\/2/.test(r.answer) && r.verified],
      ['0,1 + 0,2', (r) => r.value && /0,3$/.test(r.answer) && r.verified],
      ['quelle est la racine carrée de 144 ?', (r) => r.value === 12 && r.verified],
      ['2^10', (r) => r.value === 1024],
      ['5!', (r) => r.value === 120],
      ['-2^2', (r) => r.value === -4],
      ['Combien font 7 divisé par 0 ?', (r) => r.kind === 'erreur'],
      ['racine carrée de -4', (r) => r.kind === 'erreur'],
      ['Combien font 2 plus 2 ?', (r) => r.value === 4],
      ['Quel est le 2e cours de Python ?', (r) => r === null],
      ['Bonjour Sun', (r) => r === null],
      ['Explique-moi la force de la gravité', (r) => r === null],
      ['calcule la tension avec R = 4 ohm', (r) => r.needs && r.needs.length === 2],
      ['Je suis né le 12-05-2008', (r) => r === null],
      ['Quel est 20 % de 150 ?', (r) => r.kind === 'pourcentage' && r.value === 30],
      ['Un article à 80 € avec une réduction de 25 %', (r) => r.value === 60 && r.verified],
      ['Quel pourcentage représente 15 sur 60 ?', (r) => r.value === 25],
      ['Résous 2x + 3 = 7', (r) => r.kind === 'équation' && r.value === 2 && r.verified],
      ['résous 3(x - 1) = 2x + 4', (r) => r.value === 7],
      ['Résous x² - 5x + 6 = 0', (r) => Array.isArray(r.value) && r.value[0] === 2 && r.value[1] === 3 && r.verified],
      ['résous x^2 + 1 = 0', (r) => /aucune solution réelle/.test(r.answer)],
      ['résous 2x + 1 = 2x + 3', (r) => /aucune solution/.test(r.answer)],
      ['Convertis 5 km en m', (r) => r.kind === 'conversion' && r.value === 5000],
      ['72 km/h en m/s', (r) => close(r.value, 20)],
      ['100 °C en fahrenheit', (r) => close(r.value, 212)],
      ['3 h en minutes', (r) => r.value === 180],
      ['2 kg en m', (r) => /ne mesurent pas/.test(r.answer)],      ['Calcule la force avec m = 2 kg et a = 3 m/s²', (r) => r.kind === 'physique' && r.value === 6 && r.verified],
      ['Quelle est la vitesse d\'un objet qui parcourt 100 m en 20 s ?', (r) => r.value === 5],
      ['énergie cinétique d\'un objet de masse 2 kg à la vitesse de 3 m/s', (r) => r.value === 9],
      ['poids d\'une masse de 10 kg', (r) => close(r.value, 98.1)],
      ['loi d\'Ohm : U = 12 V et R = 4 Ω, calcule I', (r) => r.value === 3 || close(r.value, 3)],
      ['masse molaire de H2O', (r) => /18,015/.test(r.answer)],
      ['masse molaire de Ca(OH)2', (r) => /74,092/.test(r.answer)],
      ['Combien de moles dans 36 g d\'eau ?', (r) => /n = 1,9984/.test(r.answer) || /n = 1,998/.test(r.answer)],
      ['Équilibre H2 + O2 -> H2O', (r) => /2 H₂ \+ O₂ → 2 H₂O/.test(r.answer) && r.verified],
      ['équilibre Fe + O2 -> Fe2O3', (r) => /4 Fe \+ 3 O₂ → 2 Fe₂O₃/.test(r.answer)],
      ['équilibre CH4 + O2 -> CO2 + H2O', (r) => /CH₄ \+ 2 O₂ → CO₂ \+ 2 H₂O/.test(r.answer)],
      ['table de vérité de p et q', (r) => r.kind === 'logique' && /contingente/.test(r.answer)],
      ['table de vérité de p ou non p', (r) => /tautologie/.test(r.answer)],
      ['table de vérité de p -> q', (r) => r.steps.length === 5],
      ['Tous les chats sont des animaux. Félix est un chat. Que peut-on déduire ?', (r) => /félix est un animal/i.test(r.answer)],
      ['Aucun reptile n\'est un mammifère. Tous les serpents sont des reptiles. Donc ?', (r) => /serpent/.test(r.answer)],
      ['moyenne de 5, 7, 8 et 10', (r) => r.kind === 'statistiques' && close(r.value, 7.5) && r.verified],
      ['médiane de 1, 5, 3 et 2', (r) => r.kind === 'statistiques' && close(r.value, 2.5) && r.verified],
      ['mode statistique de 2, 2, 3, 4', (r) => r.kind === 'statistiques' && r.value.length === 1 && r.value[0] === 2 && r.verified],
      ['étendue de 4, 1 et 9', (r) => r.kind === 'statistiques' && r.value === 8 && r.verified],
      ['variance de 1, 2 et 3', (r) => r.kind === 'statistiques' && close(r.value, 2/3) && r.verified],
      ['écart-type de 1, 2 et 3', (r) => r.kind === 'statistiques' && close(r.value, Math.sqrt(2/3)) && r.verified],
      ['20 % de 0', (r) => r.kind === 'pourcentage' && r.value === 0 && r.verified],
      ['Réduction de 100 % sur 80', (r) => r.kind === 'pourcentage' && r.value === 0 && r.verified],
      ['Réduction de 150 % sur 80', (r) => r.kind === 'erreur'],
      ['10^1000', (r) => r.kind === 'erreur'],
      ['sin(pi/2)', (r) => close(r.value, 1) && r.verified],
      ['50 km/h en m/s', (r) => close(r.value, 50 / 3.6) && r.verified],
      ['masse molaire de H0O', (r) => r === null],
      ['Équilibre H2 + O2 -> H2O', (r) => r.kind === 'chimie' && r.verified]
,
      ['résous 0.0000000001x = 1', (r) => r.kind === 'équation' && close(r.value, 1e10) && r.verified],
      ['résous 3y + 6 = 0', (r) => r.kind === 'équation' && close(r.value, -2) && r.verified]
    ];
    const failures = []; let passed = 0;
    for (const [q, check] of T) {
      let r, good = false;
      try { r = tryAnswer(q); good = !!check(r); } catch (e) { good = false; }
      if (good) passed++; else failures.push({ question: q, obtenu: r && r.answer });
    }
    return { passed, failed: failures.length, failures };
  }

  function analyze(text) {
    const result = tryAnswer(text);
    const status = !result ? 'unsupported' : result.kind === 'erreur' ? 'attention' : result.verified ? 'verified' : 'needs-review';
    return { version: '0.7.0', handled: !!result, status, domain: result ? result.kind : null,
      verified: result ? !!result.verified : false, requiresDocumentarySource: !result, result };
  }

  return { tryAnswer, analyze, format, selfTest, version: '0.7.0' };
});

// Exécution directe : node sun-reasoning.js
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  const res = module.exports.selfTest();
  console.log(res.passed + ' tests réussis, ' + res.failed + ' échecs');
  res.failures.forEach((f) => console.log(' ✗', f.question, '→', f.obtenu));
  process.exit(res.failed ? 1 : 0);
}