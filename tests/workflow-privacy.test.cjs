"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

test("La CI documentaire ne construit ni ne collecte de PDF de discussion", () => {
  const workflow = fs.readFileSync(
    path.join(ROOT, ".github/workflows/test-sun-brain.yml"),
    "utf8"
  );

  assert.doesNotMatch(
    workflow,
    /build_sun_discussion_pdf\.py|Build and verify Sun discussion PDF/i,
    "Le workflow documentaire ne doit pas exécuter le générateur de discussion."
  );
});
