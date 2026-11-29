"use strict";

const STORE = "recipes-kb:recipes";
const KEY_STORE = "recipes-kb:apikey";
const DELETED_STORE = "recipes-kb:deleted";
function loadDeleted() {
  try { return JSON.parse(localStorage.getItem(DELETED_STORE)) || []; } catch { return []; }
}
const MODEL = "claude-sonnet-5-5";
const $ = (id) => document.getElementById(id);
const views = ["list", "recipe", "edit", "settings"];

let recipes = load();
let activeTag = null;
let editingId = null;

/* ---------- storage ---------- */
function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; }
}
function save() { localStorage.setItem(STORE, JSON.stringify(recipes)); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- navigation ---------- */
function show(name) {
  views.forEach((v) => ($("view-" + v).hidden = v !== name));
  window.scrollTo(0, 0);
}

/* ---------- list + search ---------- */
function lines(s) { return s.split("\n").map((l) => l.trim()).filter(Boolean); }

function matches(r, q) {
  if (activeTag && !r.tags.includes(activeTag)) return false;
  if (!q) return true;
  const hay = [r.title, r.source, r.notes, ...r.tags, ...r.ingredients].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function renderList() {
  const q = $("search").value.trim();
  const found = recipes.filter((r) => matches(r, q)).sort((a, b) => a.title.localeCompare(b.title));
  $("count").textContent = `${found.length} of ${recipes.length} recipes`;

  const tags = [...new Set(recipes.flatMap((r) => r.tags))].sort();
  const tf = $("tag-filter");
  tf.replaceChildren();
  tags.forEach((t) => {
    const b = document.createElement("span");
    b.className = "tag" + (t === activeTag ? " active" : "");
    b.textContent = t;
    b.onclick = () => { activeTag = activeTag === t ? null : t; renderList(); };
    tf.append(b);
  });

  const ul = $("recipe-list");
  ul.replaceChildren();
  if (!found.length) {
    const li = document.createElement("li");
    li.textContent = recipes.length ? "No matches." : "No recipes yet. Tap \"+ Add recipe\".";
    li.style.cursor = "default";
    ul.append(li);
    return;
  }
  found.forEach((r) => {
    const li = document.createElement("li");
    li.tabIndex = 0;
    const t = document.createElement("div");
    t.className = "title";
    t.textContent = r.title;
    const m = document.createElement("div");
    m.className = "muted";
    m.textContent = [r.source, r.tags.join(", ")].filter(Boolean).join(" · ");
    li.append(t, m);
    li.onclick = () => openRecipe(r.id);
    li.onkeydown = (e) => { if (e.key === "Enter") openRecipe(r.id); };
    ul.append(li);
  });
}

/* ---------- recipe view ---------- */
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function openRecipe(id) {
  const r = recipes.find((x) => x.id === id);
  if (!r) return;
  const box = $("recipe-detail");
  box.replaceChildren();
  box.append(el("h2", r.title));
  const meta = [r.source && `From: ${r.source}`, r.servings && `Serves: ${r.servings}`,
    r.prep && `Prep: ${r.prep}`, r.cook && `Cook: ${r.cook}`].filter(Boolean).join(" · ");
  if (meta) box.append(el("p", meta, "meta"));
  if (r.sourceUrl && /^https?:\/\//i.test(r.sourceUrl)) {
    const p = el("p", "Source: ", "meta");
    const a = document.createElement("a");
    a.href = r.sourceUrl; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = r.sourceUrl;
    p.append(a);
    box.append(p);
  }
  if (r.tags.length) box.append(el("p", r.tags.map((t) => "#" + t).join(" "), "meta"));
  box.append(el("h3", "Ingredients"));
  const ul = el("ul");
  r.ingredients.forEach((i) => ul.append(el("li", i)));
  box.append(ul);
  if (r.steps.length) {
    box.append(el("h3", "Steps"));
    const ol = el("ol");
    r.steps.forEach((s) => ol.append(el("li", s)));
    box.append(ol);
  }
  if (r.notes) { box.append(el("h3", "Notes")); box.append(el("p", r.notes)); }
  const actions = el("div", null, "no-print");
  const edit = el("button", "Edit"); edit.onclick = () => openEdit(r.id);
  const print = el("button", "Print"); print.onclick = () => window.print();
  actions.append(edit, print);
  box.append(actions);
  show("recipe");
}

/* ---------- add / edit ---------- */
function fillForm(r) {
  $("f-title").value = r.title || "";
  $("f-source").value = r.source || "";
  $("f-sourceurl").value = r.sourceUrl || "";
  $("f-servings").value = r.servings || "";
  $("f-prep").value = r.prep || "";
  $("f-cook").value = r.cook || "";
  $("f-ingredients").value = (r.ingredients || []).join("\n");
  $("f-steps").value = (r.steps || []).join("\n");
  $("f-tags").value = (r.tags || []).join(", ");
  $("f-notes").value = r.notes || "";
}

function openEdit(id) {
  editingId = id || null;
  const r = id ? recipes.find((x) => x.id === id) : {};
  $("edit-heading").textContent = id ? "Edit recipe" : "Add recipe";
  $("btn-delete").hidden = !id;
  fillForm(r);
  $("paste-text").value = "";
  $("photo-input").value = "";
  $("extract-status").textContent = "";
  show("edit");
}

$("recipe-form").onsubmit = (e) => {
  e.preventDefault();
  const r = {
    id: editingId || uid(),
    title: $("f-title").value.trim(),
    source: $("f-source").value.trim(),
    sourceUrl: $("f-sourceurl").value.trim(),
    servings: $("f-servings").value.trim(),
    prep: $("f-prep").value.trim(),
    cook: $("f-cook").value.trim(),
    ingredients: lines($("f-ingredients").value),
    steps: lines($("f-steps").value),
    tags: $("f-tags").value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
    notes: $("f-notes").value.trim(),
    edited: true,
  };
  const i = recipes.findIndex((x) => x.id === r.id);
  if (i >= 0) recipes[i] = r; else recipes.push(r);
  save();
  renderList();
  openRecipe(r.id);
};

$("btn-delete").onclick = () => {
  if (!confirm("Delete this recipe permanently?")) return;
  recipes = recipes.filter((x) => x.id !== editingId);
  const gone = loadDeleted();
  gone.push(editingId);
  localStorage.setItem(DELETED_STORE, JSON.stringify(gone));
  save();
  renderList();
  show("list");
};

/* ---------- Claude extraction ---------- */
const PROMPT = `Extract the recipe from the provided image(s) or text. Reply with ONLY a JSON object, no other text:
{"title":"","source":"","servings":"","prep":"","cook":"","ingredients":["one string per ingredient with quantity"],"steps":["one string per step, no numbering"],"tags":["lowercase tags like dinner, chicken, dessert"],"notes":""}
Use "" for unknown fields. Do not invent content that is not in the source. If the source is unreadable, set title to "UNREADABLE".`;

function resizeToBase64(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image: " + file.name)); };
    img.src = url;
  });
}

$("btn-extract").onclick = async () => {
  const status = $("extract-status");
  const key = localStorage.getItem(KEY_STORE);
  if (!key) { status.textContent = "Add your API key in Settings first."; return; }
  const files = [...$("photo-input").files];
  const text = $("paste-text").value.trim();
  if (!files.length && !text) { status.textContent = "Choose a photo or paste text first."; return; }

  status.textContent = "Reading...";
  $("btn-extract").disabled = true;
  try {
    const content = [];
    for (const f of files) {
      content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await resizeToBase64(f) } });
    }
    content.push({ type: "text", text: (text ? "Recipe text:\n" + text + "\n\n" : "") + PROMPT });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 2000, messages: [{ role: "user", content }] }),
    });
    if (!res.ok) throw new Error(`API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const raw = data.content.map((b) => b.text || "").join("");
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    if (json.title === "UNREADABLE") throw new Error("Image was unreadable. Try a clearer photo.");
    json.ingredients = [].concat(json.ingredients || []);
    json.steps = [].concat(json.steps || []);
    json.tags = [].concat(json.tags || []);
    fillForm(json);
    status.textContent = "Done. Check the form for errors, then save.";
  } catch (err) {
    status.textContent = "Failed: " + err.message;
  } finally {
    $("btn-extract").disabled = false;
  }
};

/* ---------- settings / backup ---------- */
function keyStatus() {
  $("key-status").textContent = localStorage.getItem(KEY_STORE) ? "Key saved." : "No key saved.";
}
$("btn-save-key").onclick = () => {
  const v = $("api-key").value.trim();
  if (!v) return;
  localStorage.setItem(KEY_STORE, v);
  $("api-key").value = "";
  keyStatus();
};
$("btn-clear-key").onclick = () => { localStorage.removeItem(KEY_STORE); keyStatus(); };

$("btn-export").onclick = () => {
  const blob = new Blob([JSON.stringify(recipes, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `recipes-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};

$("import-input").onchange = async (e) => {
  const st = $("backup-status");
  try {
    const incoming = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(incoming)) throw new Error("Not a recipe list.");
    let added = 0;
    incoming.forEach((r) => {
      if (!r || !r.title || !Array.isArray(r.ingredients) || !Array.isArray(r.steps)) return;
      const clean = { id: r.id || uid(), title: String(r.title), source: r.source || "", sourceUrl: r.sourceUrl || "", servings: r.servings || "",
        prep: r.prep || "", cook: r.cook || "", ingredients: r.ingredients.map(String), steps: r.steps.map(String),
        tags: (r.tags || []).map(String), notes: r.notes || "" };
      const i = recipes.findIndex((x) => x.id === clean.id);
      if (i >= 0) recipes[i] = clean; else { recipes.push(clean); added++; }
    });
    save(); renderList();
    st.textContent = `Imported. ${added} new recipes added.`;
  } catch (err) {
    st.textContent = "Import failed: " + err.message;
  }
  e.target.value = "";
};

/* ---------- wiring ---------- */
$("search").oninput = renderList;
$("btn-add").onclick = () => openEdit(null);
$("btn-back").onclick = () => show("list");
$("btn-cancel").onclick = () => show("list");
$("btn-settings").onclick = () => { keyStatus(); show("settings"); };
$("btn-settings-back").onclick = () => show("list");

renderList();

/* Seed recipes from recipes.json in the repo. Adds only recipes not already
   saved here and not deleted by the user; local edits are never overwritten. */
fetch("recipes.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : []))
  .then((seed) => {
    const gone = loadDeleted();
    let added = 0;
    seed.forEach((r) => {
      const have = recipes.find((x) => x.id === r.id);
      if (have) {
        if (!have.edited && (have.rev || 0) < (r.rev || 0)) {
          recipes[recipes.indexOf(have)] = r; added++;   // newer repo version, no local edits
        } else if (!have.sourceUrl && r.sourceUrl) {
          have.sourceUrl = r.sourceUrl; have.source = have.source || r.source; added++;
        }
        return;
      }
      if (gone.includes(r.id)) return;
      recipes.push(r);
      added++;
    });
    if (added) { save(); renderList(); }
  })
  .catch(() => {});
