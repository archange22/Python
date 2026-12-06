"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");

test("documentary CI never builds a discussion export", () => {
  const workflow = read(".github/workflows/test-sun-brain.yml");
  assert.doesNotMatch(workflow, /build_sun_discussion_pdf\.py/i);
  assert.doesNotMatch(workflow, /Sun discussion PDF/i);
});

test("catalogue exclusions cannot be approved or reviewed", () => {
  const catalog = JSON.parse(read("knowledge/catalog.json"));
  assert.ok(Array.isArray(catalog.documents));
  for (const entry of catalog.documents) {
    if (String(entry.verification_status || "").startsWith("excluded_")) {
      assert.equal(entry.approved, false, entry.id);
      assert.equal(entry.reviewed, false, entry.id);
    }
  }
});

test("document search applies the strict verified-document predicate", () => {
  const brain = read("sun-brain.js");
  assert.match(brain, /entry\.approved\s*===\s*true/);
  assert.match(brain, /entry\.reviewed\s*===\s*true/);
  assert.match(brain, /entry\.verification_status\s*===\s*"manual_review_complete_approved_for_publication"/);
  assert.match(brain, /\.filter\(isVerifiedDocumentEntry\)/);
});
