(function () {
  "use strict";
  const task = (async function () {
    if (typeof DecompressionStream !== "function") {
      throw new Error("Ce navigateur ne prend pas en charge la décompression gzip du runtime SUN.");
    }
    const response = await fetch("./sun-v1-runtime.js.gz", { cache: "no-store" });
    if (!response.ok) throw new Error("Runtime SUN introuvable (HTTP " + response.status + ").");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const source = await new Response(stream).text();
    const script = document.createElement("script");
    script.textContent = source;
    document.head.appendChild(script);
    if (!window.SunV1Bridge) throw new Error("Le runtime SUN V1 n'a pas exposé son pont.");
    return true;
  })();
  window.SunV1RuntimeReady = task.catch(function (error) {
    window.SunV1RuntimeError = String(error && error.message || error);
    return false;
  });
})();