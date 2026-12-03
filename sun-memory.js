(function (root) {
  "use strict";
  const VERSION = "1.0.0";
  const MAX_TURNS = 8;
  const MAX_CHARS = 9000;
  const TTL_MS = 6 * 60 * 60 * 1000;
  const FOLLOW_UP = /\b(exemple|pourquoi|comment faire|et ensuite|et apres|la suite|plus simple|detaille|developpe|continue|resume|autre exemple|et ca|avec ca|celui ci|celle ci|lequel|laquelle|et pour|et si|dans ce cas|et lui|et elle)\b/;
  function create(options) {
    const config = options || {};
    const now = typeof config.now === "function" ? config.now : Date.now;
    const maxTurns = Math.max(2, Math.min(16, Number(config.maxTurns) || MAX_TURNS));
    const ttl = Math.max(60000, Number(config.ttlMs) || TTL_MS);
    function clean(history) {
      const time = now();
      return (Array.isArray(history) ? history : []).filter(item =>
        item && (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" && item.content.trim() &&
        item.content.length <= 5000 &&
        (!Number.isFinite(Number(item.createdAt)) || time - Number(item.createdAt) <= ttl)
      ).slice(-maxTurns).map(item => ({
        role: item.role,
        content: item.content.trim().slice(0, 1800),
        createdAt: Number(item.createdAt) || time
      })).reduce((out, item) => {
        const remaining = MAX_CHARS - out.reduce((sum, entry) => sum + entry.content.length, 0);
        if (remaining > 0) out.push({ ...item, content: item.content.slice(0, remaining) });
        return out;
      }, []);
    }
    function resolve(message, history) {
      const current = String(message || "").trim().slice(0, 1800);
      const turns = clean(history);
      const previousUser = turns.slice(0, -1).reverse().find(item => item.role === "user");
      const needsContext = FOLLOW_UP.test(current.toLowerCase()) ||
        current.split(/\s+/).filter(Boolean).length <= 3 ||
        /^(et|donc|alors|mais|avec|sans|pour|ça|cela)\b/i.test(current);
      const used = Boolean(needsContext && previousUser);
      const query = used ? (previousUser.content + " " + current).slice(-2600) : current;
      const recent = turns.slice(-4).map(item => item.role + ": " + item.content);
      return {
        version: VERSION, query, history: turns, used,
        summary: recent.join("\n").slice(-4200),
        previousUser: previousUser ? previousUser.content : null
      };
    }
    return { version: VERSION, clean, resolve, limits: { maxTurns, maxChars: MAX_CHARS, ttlMs: ttl } };
  }
  root.SunMemory = { version: VERSION, create };
})(typeof window !== "undefined" ? window : self);
