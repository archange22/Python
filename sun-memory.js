(function (root) {
  "use strict";

  const VERSION = "1.1.0";
  const STORAGE_KEY = "sun-memory-facts-v1";
  const MAX_MESSAGES = 16;
  const MAX_CONTEXT_CHARS = 12000;
  const MAX_MESSAGE_CHARS = 3000;
  const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000;
  const MAX_FACTS = 60;
  const MAX_FACT_CHARS = 600;
  const FOLLOW_UP = /\b(exemple|pourquoi|comment faire|et ensuite|et apres|la suite|plus simple|plus clairement|detaille|developpe|continue|resume|autre exemple|et ca|avec ca|celui ci|celle ci|lequel|laquelle|et pour|et si|dans ce cas|et lui|et elle|precise|explique davantage|qu est ce que tu veux dire)\b/;

  function normalize(value) {
    return String(value || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  function create(options) {
    const config = options || {};
    const now = typeof config.now === "function" ? config.now : Date.now;
    const maxMessages = Math.max(4, Math.min(24, Number(config.maxMessages || config.maxTurns) || 12));
    const ttl = Math.max(60000, Number(config.ttlMs) || DEFAULT_TTL_MS);
    let sequence = 0;
    const storage = config.storage || (root && root.localStorage ? root.localStorage : null);
    let facts = [];

    function clean(history) {
      const time = now();
      let remaining = MAX_CONTEXT_CHARS;
      const valid = (Array.isArray(history) ? history : []).filter(item => {
        if (!item || (item.role !== "user" && item.role !== "assistant")) return false;
        if (typeof item.content !== "string" || !item.content.trim() || item.content.length > 8000) return false;
        const stamp = Number(item.createdAt);
        if (!Number.isFinite(stamp)) return true;
        const age = time - stamp;
        return age >= -5 * 60 * 1000 && age <= ttl;
      }).slice(-maxMessages);

      const output = [];
      for (const item of valid) {
        if (remaining <= 0) break;
        const content = item.content.trim().slice(0, Math.min(MAX_MESSAGE_CHARS, remaining));
        if (!content) continue;
        output.push({
          role: item.role,
          content,
          createdAt: Number(item.createdAt) || time
        });
        remaining -= content.length;
      }
      return output;
    }

    function summarize(history, limit) {
      const turns = clean(history);
      const selected = turns.slice(-Math.max(2, Math.min(8, Number(limit) || 6)));
      return selected.map(item => (item.role === "user" ? "Utilisateur : " : "Sun : ") + item.content)
        .join("\n").slice(-5000);
    }

    function resolve(message, history) {
      const current = String(message || "").trim().slice(0, MAX_MESSAGE_CHARS);
      const turns = clean(history);
      const previousUsers = turns.slice(0, -1).filter(item => item.role === "user");
      const previousUser = previousUsers[previousUsers.length - 1] || null;
      const previousAssistant = turns.slice(0, -1).reverse().find(item => item.role === "assistant") || null;
      const wordCount = normalize(current).split(/\s+/).filter(Boolean).length;
      const lower = normalize(current);
      const needsContext = FOLLOW_UP.test(lower) || wordCount <= 4 ||
        /^(et|donc|alors|mais|avec|sans|pour|ca|cela|ceux|celles|lui|elle)\b/.test(lower);
      const used = Boolean(needsContext && previousUser);
      const query = used
        ? (previousUser.content + " " + current).slice(-3600)
        : current;
      const recent = turns.slice(-6);
      return {
        version: VERSION,
        query,
        history: turns,
        used,
        reason: used ? "follow-up-with-previous-user-turn" : "standalone-question",
        summary: summarize(recent, 6),
        previousUser: previousUser ? previousUser.content : null,
        previousAssistant: previousAssistant ? previousAssistant.content.slice(0, 1400) : null,
        contextMessages: recent.length
      };
    }

    function loadFacts() {
      if (!storage || typeof storage.getItem !== "function") return [];
      try {
        const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(item =>
          item && typeof item.id === "string" &&
          typeof item.text === "string" && item.text.trim() &&
          item.text.length <= MAX_FACT_CHARS
        ).slice(-MAX_FACTS);
      } catch (_) {
        return [];
      }
    }

    function saveFacts() {
      if (!storage || typeof storage.setItem !== "function") return false;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(facts.slice(-MAX_FACTS)));
        return true;
      } catch (_) {
        return false;
      }
    }

    facts = loadFacts();

    function remember(value, metadata) {
      const text = String(value || "").trim();
      if (!text || text.length > MAX_FACT_CHARS) {
        return { saved: false, reason: "invalid-length" };
      }
      if (/\b(password|mot de passe|jeton|token|api[_ -]?key|clé privée|private key)\b/i.test(text) ||
          /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
        return { saved: false, reason: "sensitive-content" };
      }
      const meta = metadata || {};
      const category = String(meta.category || "note").trim().slice(0, 40);
      const id = String(meta.id || ("memory-" + now() + "-" + (++sequence)));
      const existing = facts.findIndex(item => item.id === id);
      const entry = { id, text, category, updatedAt: now() };
      if (existing >= 0) facts.splice(existing, 1);
      facts.push(entry);
      facts = facts.slice(-MAX_FACTS);
      return { saved: saveFacts() || !storage, id, category, count: facts.length };
    }

    function recall(query, options) {
      const queryWords = Array.from(new Set(normalize(query).split(/\s+/).filter(word => word.length > 2)));
      if (!queryWords.length) return [];
      const limit = Math.max(1, Math.min(8, Number(options && options.limit) || 3));
      return facts.map(item => {
        const words = new Set(normalize(item.text + " " + item.category).split(/\s+/));
        const matched = queryWords.filter(word => words.has(word));
        return { ...item, score: matched.length / queryWords.length, matched };
      }).filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || b.updatedAt - a.updatedAt)
        .slice(0, limit);
    }

    function forget(id) {
      const before = facts.length;
      facts = facts.filter(item => item.id !== id);
      if (facts.length !== before) {
        if (!facts.length && storage && typeof storage.removeItem === "function") {
          try { storage.removeItem(STORAGE_KEY); } catch (_) { saveFacts(); }
        } else saveFacts();
      }
      return facts.length !== before;
    }

    function forgetMatching(value) {
      const needle = normalize(value);
      if (!needle) return 0;
      const matches = facts.filter(item => {
        const text = normalize(item.text);
        return text.includes(needle) || needle.includes(text);
      });
      matches.forEach(item => forget(item.id));
      return matches.length;
    }

    function clear() {
      facts = [];
      if (storage && typeof storage.removeItem === "function") {
        try { storage.removeItem(STORAGE_KEY); } catch (_) { saveFacts(); }
      } else saveFacts();
      return true;
    }

    return {
      version: VERSION,
      clean,
      summarize,
      resolve,
      remember,
      recall,
      forget,
      forgetMatching,
      clear,
      list: () => facts.map(item => ({ ...item })),
      limits: { maxMessages, maxChars: MAX_CONTEXT_CHARS, ttlMs: ttl, maxFacts: MAX_FACTS, maxFactChars: MAX_FACT_CHARS }
    };
  }

  root.SunMemory = { version: VERSION, create };
})(typeof window !== "undefined" ? window : self);
