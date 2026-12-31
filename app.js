// THE BRAIN. Reads the quiz answers, scores every product, and shows the best one for each step.
{
  const $ = (id) => document.getElementById(id);

  const STEPS = [
    { id: "primer", label: "Primer", how: "Goes on first, over moisturizer" },
    { id: "foundation", label: "Foundation", how: "Blend from the center out" },
    { id: "concealer", label: "Concealer", how: "Only where you want extra cover" },
    { id: "bronzer", label: "Bronzer", how: "Forehead, under cheekbones, jaw" },
    { id: "blush", label: "Blush", how: "Cheeks, blended up and back" },
    { id: "highlighter", label: "Highlighter", how: "Tops of the cheekbones" },
    { id: "spray", label: "Setting spray", how: "Last step, eyes closed" }
  ];
  const SKIN = ["oily", "dry", "combination", "normal"];
  const CONCERN_WORDS = {
    acne: "breakouts", redness: "redness", pores: "visible pores", texture: "rough texture",
    spots: "dark spots", circles: "dark circles", sensitive: "sensitive skin"
  };

  // What the quiz starts on. "swaps" counts how many times someone pressed Swap on each step.
  const START = { skin: "oily", concerns: ["acne"], cover: 3, finish: "any", tier: "m", swaps: {} };
  let state = structuredClone(START);

  // ---- Scoring: a higher number means a better match ----
  function score(p) {
    let s = p.skin[SKIN.indexOf(state.skin)] * 3;
    for (const c of state.concerns) {
      if (p.good.includes(c)) s += 2;
      if (p.avoid.includes(c)) s -= 6;
    }
    if (p.cover) {
      // Lose points for each level away from the coverage they asked for
      s -= Math.min(...p.cover.map((c) => Math.abs(c - state.cover))) * 4;
    }
    if (state.finish !== "any") {
      const order = ["matte", "natural", "dewy"];
      s -= Math.abs(order.indexOf(p.finish) - order.indexOf(state.finish)) * 2.5;
    }
    return s;
  }

  function ranked(step) {
    return PRODUCTS
      .filter((p) => p.step === step && (state.tier === "any" || p.tiers.includes(state.tier)))
      .sort((a, b) => score(b) - score(a) || a.price - b.price);
  }

  function pick(step) {
    const list = ranked(step);
    return { product: list[(state.swaps[step] || 0) % list.length], count: list.length };
  }

  // The short "Good for" line, using only things the shopper actually told us
  function matches(p) {
    const out = [];
    if (p.skin[SKIN.indexOf(state.skin)] >= 2) out.push(state.skin + " skin");
    for (const c of state.concerns) if (p.good.includes(c)) out.push(CONCERN_WORDS[c]);
    if (p.cover && p.cover.includes(state.cover)) out.push(["", "light", "medium", "full"][state.cover] + " coverage");
    return out;
  }

  const money = (n) => "$" + n.toFixed(2);

  function render() {
    const picks = STEPS.map((s) => ({ ...s, ...pick(s.id) }));

    $("list").innerHTML = picks.map(({ id, label, how, product: p, count }) => {
      const m = matches(p);
      return `<li>
        <svg class="art" aria-hidden="true"><use href="#i-${id}"/></svg>
        <div class="what">
          <p class="step"><b>${label}</b> ${how}</p>
          <h3>${p.brand} ${p.name}</h3>
          <p>${p.why}</p>
          ${m.length ? `<p class="fit">Good for ${m.join(", ")}</p>` : ""}
        </div>
        <div class="buy">
          <strong>${money(p.price)}</strong>
          <a href="${p.url}" target="_blank" rel="noopener" aria-label="Shop ${p.brand} ${p.name}">Shop it</a>
          <button type="button" id="swap-${id}" data-swap="${id}" ${count < 2 ? "disabled" : ""} aria-label="Swap the ${label.toLowerCase()}">Swap</button>
        </div>
      </li>`;
    }).join("");

    const total = picks.reduce((sum, x) => sum + x.product.price, 0);
    $("total").textContent = money(total);
    const worries = state.concerns.map((c) => CONCERN_WORDS[c]);
    $("summary").textContent = "For " + state.skin + " skin" + (worries.length ? " with " + worries.join(", ") : "") + ".";
    save();
  }

  // ---- Remember answers in this browser ----
  function save() {
    try { localStorage.setItem("base-match", JSON.stringify(state)); } catch {}
  }

  function showAnswers() {
    for (const input of $("quiz").elements) {
      if (input.name === "concern") input.checked = state.concerns.includes(input.value);
      else if (input.type === "radio") input.checked = String(state[input.name]) === input.value;
    }
  }

  $("quiz").addEventListener("change", () => {
    const f = new FormData($("quiz"));
    state = {
      skin: f.get("skin"), concerns: f.getAll("concern"), cover: Number(f.get("cover")),
      finish: f.get("finish"), tier: f.get("tier"), swaps: {}
    };
    render();
  });
  $("quiz").addEventListener("submit", (e) => {
    e.preventDefault();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("routine").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    $("routine").focus({ preventScroll: true });
  });
  $("reset").addEventListener("click", () => { state = structuredClone(START); showAnswers(); render(); });

  $("list").addEventListener("click", (e) => {
    const step = e.target.dataset?.swap;
    if (!step) return;
    state.swaps[step] = (state.swaps[step] || 0) + 1;
    render();
    $("swap-" + step).focus();
  });

  $("copy").addEventListener("click", async () => {
    const text = STEPS.map((s) => {
      const p = pick(s.id).product;
      return `${s.label}: ${p.brand} ${p.name}, ${money(p.price)}\n${p.url}`;
    }).join("\n\n");
    try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copied"; }
    catch { $("copy").textContent = "Couldn't copy"; }
    setTimeout(() => { $("copy").textContent = "Copy my list"; }, 1800);
  });

  // Show the true price span on each budget button, worked out from the product list
  for (const t of ["b", "m", "h"]) {
    const prices = PRODUCTS.filter((p) => p.tiers.includes(t)).map((p) => p.price);
    $("span-" + t).textContent = `$${Math.floor(Math.min(...prices))} to $${Math.ceil(Math.max(...prices))} each`;
  }
  $("checked").textContent = PRICES_CHECKED;

  function start(saved) {
    try { saved = saved?.skin ? saved : JSON.parse(localStorage.getItem("base-match")); } catch {}
    if (saved && SKIN.includes(saved.skin)) state = { ...structuredClone(START), ...saved };
    showAnswers();
    render();
  }
  start();
}
