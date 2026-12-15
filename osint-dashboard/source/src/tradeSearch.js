const providers = {
  chatgpt: { name: "ChatGPT", url: "https://chatgpt.com/" },
  claude: { name: "Claude", url: "https://claude.ai/new" },
  gemini: { name: "Gemini", url: "https://gemini.google.com/app" },
  copilot: { name: "Copilot", url: "https://copilot.microsoft.com/" },
  perplexity: { name: "Perplexity", url: "https://www.perplexity.ai/" },
  grok: { name: "Grok", url: "https://grok.com/" },
  deepseek: { name: "DeepSeek", url: "https://chat.deepseek.com/" },
  qwen: { name: "Qwen", url: "https://chat.qwen.ai/" },
  kimi: { name: "Kimi", url: "https://www.kimi.com/" },
  doubao: { name: "Doubao", url: "https://www.doubao.com/chat/" },
  glm: { name: "GLM", url: "https://chat.z.ai/" },
  yuanbao: { name: "Yuanbao", url: "https://yuanbao.tencent.com/" },
  meta: { name: "Meta AI", url: "https://www.meta.ai/" },
  mistral: { name: "Mistral Vibe", url: "https://chat.mistral.ai/" },
  huggingchat: { name: "HuggingChat", url: "https://huggingface.co/chat/" },
  ollama: { name: "Ollama", url: "https://ollama.com/" },
  openhands: { name: "OpenHands", url: "https://github.com/All-Hands-AI/OpenHands" },
  openwebui: { name: "Open WebUI", url: "https://openwebui.com/" },
};

const commodities = [
  { name: "Iron ore", terms: ["iron ore", "iron ores", "2601", "260111", "260112"], codes: ["260111", "260112"] },
  { name: "Copper ore", terms: ["copper ore", "copper ores", "260300"], codes: ["260300"] },
  { name: "Bauxite", terms: ["bauxite", "aluminium ore", "aluminum ore", "aluminium ores", "aluminum ores", "260600"], codes: ["260600"] },
  { name: "Crude oil", terms: ["crude oil", "crude petroleum", "270900"], codes: ["270900"] },
];

const countryAliases = {
  ARE: ["UAE"],
  CHN: ["PRC"],
  COD: ["DR Congo", "Democratic Republic of the Congo"],
  GBR: ["UK", "Great Britain", "United Kingdom"],
  HKG: ["Hong Kong"],
  KOR: ["Republic of Korea", "South Korea"],
  PRK: ["North Korea"],
  USA: ["USA", "US", "United States"],
};

function enableProviderDrag(row) {
  const tabs = row.querySelector(".provider-tabs");
  const originals = [...tabs.querySelectorAll("label")];
  const providerInputs = originals.map(label => label.querySelector("input"));
  let drag;
  let suppressClick = false;
  let inertiaFrame = 0;
  let centerFrame = 0;
  let gravityTimer = 0;
  let cycleWidth = 0;

  function makeGhost(label) {
    const input = label.querySelector("input");
    const ghost = document.createElement("div");
    ghost.className = "provider-ghost";
    ghost.dataset.provider = input.value;
    ghost.setAttribute("aria-hidden", "true");
    ghost.append(label.querySelector(":scope > span").cloneNode(true));
    return ghost;
  }

  const before = originals.map(makeGhost);
  const after = originals.map(makeGhost);
  tabs.prepend(...before);
  tabs.append(...after);

  function measureCycle() {
    const first = originals[0];
    const gap = parseFloat(getComputedStyle(tabs).columnGap) || 0;
    cycleWidth = originals.length * (first.getBoundingClientRect().width + gap);
    return cycleWidth;
  }

  function centerProvider(value) {
    const candidates = [
      ...originals.filter(label => label.querySelector("input").value === value),
      ...tabs.querySelectorAll(`.provider-ghost[data-provider="${value}"]`),
    ];
    if (!candidates.length) return;
    const bounds = row.getBoundingClientRect();
    const center = bounds.left + row.clientWidth / 2;
    const target = candidates.reduce((best, item) => {
      const itemCenter = item.getBoundingClientRect().left + item.getBoundingClientRect().width / 2;
      return Math.abs(itemCenter - center) < Math.abs(best.getBoundingClientRect().left + best.getBoundingClientRect().width / 2 - center) ? item : best;
    });
    const itemCenter = target.getBoundingClientRect().left + target.getBoundingClientRect().width / 2;
    stopInertia();
    if (centerFrame) cancelAnimationFrame(centerFrame);
    const start = row.scrollLeft;
    const distance = itemCenter - center;
    if (Math.abs(distance) < 1) return;
    let startedAt;
    const drift = time => {
      startedAt ??= time;
      const progress = Math.min((time - startedAt) / 60000, 1);
      const ease = 1 - (1 - progress) ** 3;
      row.scrollLeft = start + distance * ease;
      if (progress < 1) centerFrame = requestAnimationFrame(drift);
      else {
        row.scrollLeft = start + distance;
        centerFrame = 0;
        recenter();
      }
    };
    centerFrame = requestAnimationFrame(drift);
  }

  function stopCentering() {
    if (centerFrame) cancelAnimationFrame(centerFrame);
    centerFrame = 0;
  }

  function stopGravity() {
    if (gravityTimer) window.clearTimeout(gravityTimer);
    gravityTimer = 0;
  }

  function scheduleGravity() {
    stopGravity();
    gravityTimer = window.setTimeout(() => {
      gravityTimer = 0;
      const selected = providerInputs.find(input => input.checked)?.value;
      if (selected && !drag) centerProvider(selected);
    }, 500);
  }

  function recenter() {
    if (!cycleWidth) return;
    if (row.scrollLeft < cycleWidth * .5) row.scrollLeft += cycleWidth;
    else if (row.scrollLeft > cycleWidth * 2.5) row.scrollLeft -= cycleWidth;
  }

  function syncGhostSelection() {
    const selected = providerInputs.find(input => input.checked)?.value;
    tabs.querySelectorAll(".provider-ghost").forEach(ghost => {
      ghost.classList.toggle("selected", ghost.dataset.provider === selected);
    });
    if (selected) centerProvider(selected);
    else {
      stopCentering();
      stopGravity();
    }
  }

  function toggleProvider(value) {
    const input = providerInputs.find(item => item.value === value);
    if (!input) return;
    input.checked = !input.checked;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function stopInertia() {
    if (inertiaFrame) cancelAnimationFrame(inertiaFrame);
    inertiaFrame = 0;
  }

  function coast(velocity) {
    let lastTime = performance.now();
    velocity *= 1.6;
    const move = time => {
      const delta = Math.min(time - lastTime, 40);
      lastTime = time;
      row.scrollLeft += velocity * delta;
      recenter();
      velocity *= Math.exp(-delta / 1100);
      if (Math.abs(velocity) > .015) inertiaFrame = requestAnimationFrame(move);
      else {
        inertiaFrame = 0;
        scheduleGravity();
      }
    };
    inertiaFrame = requestAnimationFrame(move);
  }

  tabs.addEventListener("click", event => {
    if (event.target.closest(".provider-ghost, label")) event.preventDefault();
  });
  tabs.addEventListener("dblclick", event => {
    const ghost = event.target.closest(".provider-ghost");
    const label = event.target.closest("label");
    const input = label?.querySelector("input");
    if (!ghost && !input) return;
    event.preventDefault();
    toggleProvider(ghost?.dataset.provider || input.value);
  });
  row.addEventListener("scroll", () => {
    recenter();
    if (!drag && !inertiaFrame) scheduleGravity();
  }, { passive: true });
  window.addEventListener("resize", () => { measureCycle(); recenter(); }, { passive: true });

  row.addEventListener("wheel", event => {
    stopInertia();
    stopCentering();
    stopGravity();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? row.clientWidth : 1;
    event.preventDefault();
    row.scrollLeft += delta * scale * 1.75;
    recenter();
    scheduleGravity();
  }, { passive: false });

  row.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    stopInertia();
    stopCentering();
    stopGravity();
    const now = performance.now();
    drag = { id: event.pointerId, startX: event.clientX, lastX: event.clientX, lastTime: now, moved: false, velocity: 0, samples: [{ x: event.clientX, time: now }] };
  });

  row.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const now = performance.now();
    const deltaX = event.clientX - drag.lastX;
    if (!drag.moved && Math.abs(event.clientX - drag.startX) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      row.setPointerCapture(event.pointerId);
      row.classList.add("dragging");
    }
    row.scrollLeft -= deltaX;
    drag.samples.push({ x: event.clientX, time: now });
    while (drag.samples.length > 2 && now - drag.samples[0].time > 100) drag.samples.shift();
    const sample = drag.samples[0];
    const elapsed = Math.max(12, now - sample.time);
    drag.velocity = Math.max(-3.5, Math.min(3.5, -(event.clientX - sample.x) / elapsed));
    drag.lastX = event.clientX;
    drag.lastTime = now;
    recenter();
  });

  row.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const { moved, velocity } = drag;
    drag = undefined;
    row.classList.remove("dragging");
    if (moved) {
      suppressClick = true;
      window.setTimeout(() => { suppressClick = false; }, 0);
      coast(velocity);
    } else scheduleGravity();
  });
  row.addEventListener("pointercancel", event => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    row.classList.remove("dragging");
    scheduleGravity();
  });
  row.addEventListener("lostpointercapture", event => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    row.classList.remove("dragging");
    scheduleGravity();
  });
  row.addEventListener("click", event => {
    if (suppressClick && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick = false;
  }, true);

  measureCycle();
  row.scrollLeft = cycleWidth;
  syncGhostSelection();
  tabs.addEventListener("change", syncGhostSelection);
}

export async function mountTradeSearch(root, baseUrl, { takeIntroGlobe } = {}) {
  const map = root.querySelector("#world-map");
  const frame = map.querySelector(".globe-frame");
  const form = root.querySelector("#map-search");
  const input = root.querySelector("#map-query");
  const status = root.querySelector("#map-status");
  const countryDetail = root.querySelector("#country-detail");
  enableProviderDrag(form.querySelector(".provider-slider"));
  let countries = [];
  let countryRequest;
  let exportsRequest;
  let activeSearch = 0;
  let selectedCountry;
  let globe;
  let fallbackCountries = [];
  let highlightedCountries = new Set();
  let countryProducts = new Map();

  function normalize(value) {
    return value.normalize("NFD").replace(/\p{Mark}/gu, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function containsTerm(query, term) {
    return query.includes(` ${normalize(term)} `);
  }

  async function get(url) {
    const response = await fetch(new URL(url, baseUrl));
    if (!response.ok) throw new Error(`Could not load ${url}`);
    return response;
  }

  async function showFallback() {
    globe = undefined;
    const response = await get("world-map.svg");
    const xml = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    const svg = document.importNode(xml.documentElement, true);
    if (svg.localName !== "svg") throw new Error("Invalid world map");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Equal Earth world map");
    fallbackCountries = Array.from(svg.querySelectorAll("[data-country]"));
    map.classList.add("flat-map");
    map.replaceChildren(svg);
    updateHighlights();
  }

  function getCountries() {
    countryRequest ??= get("globe-boundaries.json").then(response => response.json()).then(entries => {
      countries = entries;
    }).catch(error => {
      countryRequest = undefined;
      throw error;
    });
    return countryRequest;
  }

  function selectCountry(country, focus = false) {
    selectedCountry = country;
    if (!country) {
      countryDetail.textContent = "";
    } else {
      const products = countryProducts.get(country.code);
      countryDetail.textContent = products?.length
        ? `${country.name} · Reported exports in 2024: ${products.join(", ")}`
        : country.name;
      if (focus) globe?.focusCountry(country.code);
    }
    updateHighlights();
  }

  function updateHighlights() {
    globe?.setHighlights(highlightedCountries, selectedCountry?.code);
    for (const element of fallbackCountries) {
      const { country } = element.dataset;
      const matched = highlightedCountries.has(country);
      const selected = selectedCountry?.code === country;
      element.classList.toggle("match", matched);
      element.classList.toggle("selected", selected);
      element.querySelector("[data-marker]")?.setAttribute("visibility", matched || selected ? "visible" : "hidden");
    }
  }

  function highlight(matches) {
    highlightedCountries = matches;
    updateHighlights();
  }

  function showSources(codes) {
    codes.forEach((code, index) => {
      const link = document.createElement("a");
      link.href = `https://wits.worldbank.org/trade/comtrade/en/country/ALL/year/2024/tradeflow/Exports/partner/WLD/product/${code}`;
      link.textContent = codes.length === 1 ? "Source" : `HS ${code}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      status.append(index ? ", " : " · ", link);
    });
  }

  function selectByCode(code) {
    selectCountry(countries.find(country => country.code === code));
  }

  function recoverGlobe() {
    showFallback().catch(() => {});
  }

  async function startGlobe() {
    const [{ mountTradeGlobe }] = await Promise.all([import("./tradeGlobe.js"), getCountries()]);
    globe = await mountTradeGlobe(frame, countries, selectByCode, recoverGlobe, {
      takeIntroGlobe,
      textureUrl: new URL("../blue-marble.jpg", baseUrl),
    });
    updateHighlights();
    if (selectedCountry) globe.focusCountry(selectedCountry.code);
  }

  map.addEventListener("click", event => {
    const country = event.target.closest("[data-country]");
    if (country) selectByCode(country.dataset.country);
  });

  input.addEventListener("input", () => {
    if (input.value.trim()) return;
    activeSearch++;
    countryProducts = new Map();
    selectCountry();
    highlight(new Set());
    status.textContent = "";
  });

  function selectedProvider() {
    return providers[form.elements.provider.value];
  }

  form.addEventListener("change", event => {
    if (event.target.name !== "provider") return;
    activeSearch++;
    status.textContent = "";
  });

  async function openProvider(provider, prompt, search) {
    const copy = navigator.clipboard?.writeText(prompt).then(() => true, () => false);
    window.open(provider.url, "_blank", "noopener,noreferrer");
    const copied = await copy;
    if (search !== activeSearch) return;
    status.textContent = copied ? "Prompt copied. Paste it into " : "Copy your prompt and paste it into ";
    const link = document.createElement("a");
    link.href = provider.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = provider.name;
    status.append(link, ".");
    if (!copied) input.select();
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const prompt = input.value.trim();
    if (!prompt) return;
    const search = ++activeSearch;
    const provider = selectedProvider();
    if (provider) {
      await openProvider(provider, prompt, search);
      return;
    }
    const query = ` ${normalize(input.value)} `;
    const products = commodities.filter(({ terms }) => terms.some(term => containsTerm(query, term)));
    countryProducts = new Map();
    selectCountry();
    status.textContent = "Searching…";

    try {
      await getCountries();
      if (search !== activeSearch) return;

      const selectedCountries = countries.filter(({ code, name }) =>
        [name, ...(countryAliases[code] ?? [])].some(term => containsTerm(query, term))
      );
      const selectedCodes = new Set(selectedCountries.map(({ code }) => code));
      if (products.length === 0) {
        highlight(selectedCodes);
        if (selectedCountries.length === 1) selectCountry(selectedCountries[0], true);
        status.textContent = selectedCountries.length
          ? selectedCountries.map(({ name }) => name).join(", ")
          : "No match. Try a country name, iron ore, copper ore, bauxite, or crude oil.";
        return;
      }

      exportsRequest ??= get("exports-2024.json").then(response => response.json()).catch(error => {
        exportsRequest = undefined;
        throw error;
      });
      const exportsByProduct = await exportsRequest;
      if (search !== activeSearch) return;

      const productCodes = [...new Set(products.flatMap(({ codes }) => codes))];
      const exporters = new Set(productCodes.flatMap(code => exportsByProduct[code]));
      const matched = new Set(countries.filter(({ code }) =>
        exporters.has(code) && (selectedCodes.size === 0 || selectedCodes.has(code))
      ).map(({ code }) => code));
      countryProducts = new Map([...matched].map(code => [
        code,
        products.filter(product => product.codes.some(productCode => exportsByProduct[productCode].includes(code)))
          .map(product => product.name),
      ]));
      highlight(matched);
      if (selectedCountry) selectCountry(selectedCountry);
      const productNames = products.map(({ name }) => name).join(", ");
      status.textContent = `${productNames} · ${matched.size} matching ${matched.size === 1 ? "exporter" : "exporters"} in 2024`;
      showSources(productCodes);
    } catch {
      if (search !== activeSearch) return;
      highlight(new Set());
      status.textContent = "Search could not load. Try again.";
    }
  });
  if (takeIntroGlobe) await startGlobe();
  else startGlobe().catch(recoverGlobe);

}
