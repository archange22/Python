"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");

test("Le runtime Transformer est chargé avant Sun Brain", () => {
  const html = read("index.html");
  assert.ok(html.indexOf('src="./sun-v1-loader.js"') < html.indexOf('src="./sun-brain.js"'));
  const sw = read("sw.js");
  assert.match(sw, /\.\/sun-v1-loader\.js/);
  assert.match(sw, /\.\/sun-v1-runtime\.js\.gz/);
  assert.match(sw, /academique-shell-v42/);
});

test("Le chemin de réponse n'instancie plus le MLP ni le RNN historiques", () => {
  const brain = read("sun-brain.js");
  assert.match(brain, /const generatorEngine = null/);
  assert.match(brain, /const autoregressiveEngine = null/);
  assert.match(brain, /const learningEngine = null/);
  assert.match(brain, /window\.SunV1Bridge\.answer\(message/);
  assert.match(brain, /L'ancien MLP\/RNN reste désactivé/);
  const activeReply = brain.match(/async function reply\(message, history\) \{([\s\S]*?)const text = norm\(message\);/);
  assert.ok(activeReply, "Le chemin Transformer de reply doit être identifiable.");
  assert.doesNotMatch(activeReply[1], /generatorEngine\.generate\(/);
});

test("Le pont refuse de revenir à l'ancien moteur", () => {
  const runtime = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "sun-v1-runtime.js.gz"))).toString("utf8");
  assert.match(runtime, /root\.SunV1Bridge/);
  assert.match(runtime, /Le Transformer SUN n'est pas chargé/);
  assert.doesNotMatch(runtime, /mode:\s*["']legacy["']/);
  assert.match(runtime, /root\.SunEngine\.create/);
  assert.match(runtime, /root\.SunRag\.retriever/);
});

test("Le chargeur vérifie le runtime et expose une promesse d'initialisation", () => {
  const loader = read("sun-v1-loader.js");
  assert.match(loader, /DecompressionStream/);
  assert.match(loader, /window\.SunV1RuntimeReady/);
  assert.match(loader, /window\.SunV1Bridge/);
});

test("Le dossier modèle ne prétend pas contenir des poids entraînés", () => {
  const modelReadme = read("sun-v1/model/README.md");
  assert.match(modelReadme, /ne contient pas de poids non entraînés/);
  assert.match(modelReadme, /sun-int8\.onnx/);
});
