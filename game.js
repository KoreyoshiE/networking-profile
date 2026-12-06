import { renderScene, stationTrainBounds } from "./art.js";
import { drawMira } from "./sprite.js";

const WIDTH = 384;
const HEIGHT = 216;
const FILM = 8;
const STORAGE = "somewhere-on-film:journal:v1";
const LIGHTS = ["dawn", "day", "dusk"];
const LENSES = [
  { name: "28 mm · Wide", width: 288, height: 162 },
  { name: "50 mm · Normal", width: 216, height: 120 },
  { name: "85 mm · Near", width: 144, height: 81 },
];
const SUPPLIES = {
  tea: { name: "Flask of tea", note: "the flask kept her hands warm" },
  scarf: { name: "Wind scarf", note: "her scarf dried in the salt air" },
  oats: { name: "Oat biscuit", note: "she saved half the biscuit for the way back" },
};
const PLACES = {
  home: {
    name: "Driftwood Loft", note: "Above the tide line", label: "The photographer’s loft",
    times: ["06:18", "12:26", "18:42"], weather: ["Salt haze", "Clear", "Blue hour"],
    walk: [[196, 188, "write"], [220, 187, "watch"], [155, 186, "sit"]],
    welcome: "The view from here looks different every hour. I’ve left some film by the door.",
    hello: [
      "The light is better when it stops trying to impress you.",
      "I always look for a window that someone has left on.",
      "The journal is where the days go when they start to blur.",
    ],
  },
  station: {
    name: "Juniper Halt", note: "The line through the tall grass", label: "Juniper Halt · Platform 02",
    times: ["07:08", "14:17", "18:55"], weather: ["Thin mist", "Sun breaks", "Long shadows"],
    walk: [[188, 205, "watch"], [238, 204, "idle"], [132, 200, "camera"]],
    welcome: "The old clock never moved on. The trains still do.",
    hello: ["You can hear the crossing bell through the grass.", "Let’s see what the rails look like a little closer."],
    position: [103, 97], subject: "Platform sign", souvenir: "Brass platform token", glyph: "▣",
    postcard: "The platform was warm long after the sun touched the trees.",
  },
  coast: {
    name: "Saltlight Point", note: "Beyond the last sea wall", label: "Saltlight Point · North shore",
    times: ["06:36", "13:05", "19:24"], weather: ["Silver tide", "Onshore breeze", "Glass water"],
    walk: [[158, 202, "watch"], [210, 203, "camera"], [91, 202, "sit"]],
    welcome: "If the gulls go quiet, you can hear the light turning.",
    hello: ["The lighthouse keeps time in a language made of light.", "Let the water settle for a moment before you press the shutter."],
    position: [101, 68], subject: "Lighthouse", souvenir: "Sea glass", glyph: "◆",
    postcard: "The tower took its time sending a little light back across the water.",
  },
  rain: {
    name: "Lantern Corner", note: "The last shop with its light on", label: "Lantern Corner · Night bus",
    times: ["06:44", "15:30", "21:11"], weather: ["Light rain", "Steady rain", "Rain in the lamps"],
    walk: [[232, 199, "watch"], [278, 202, "idle"], [150, 200, "camera"]],
    welcome: "The shopkeeper lets the radio play after closing.",
    hello: ["The reflections hold still for less time than you think.", "Someone left a light on above the shop. I’m glad."],
    position: [129, 136], subject: "Lit shop window", souvenir: "Lantern matchbook", glyph: "▧",
    postcard: "Someone stopped to shelter under the awning, then went back out into the rain.",
  },
};

const element = (id) => document.getElementById(id);
const world = element("world");
const ctx = world.getContext("2d", { alpha: false });
const finder = element("finder");
const story = element("story");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
ctx.imageSmoothingEnabled = false;

function blankState() {
  return { scene: "home", light: "dusk", film: FILM, selected: [], finds: {}, entries: [],
    photoCount: 0, expedition: null, tip: 0 };
}

function load() {
  const initial = blankState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE));
    if (!saved || typeof saved !== "object") return initial;
    if (Object.hasOwn(PLACES, saved.scene)) initial.scene = saved.scene;
    if (LIGHTS.includes(saved.light)) initial.light = saved.light;
    if (Number.isInteger(saved.film) && saved.film >= 0 && saved.film <= FILM) initial.film = saved.film;
    if (Array.isArray(saved.selected)) initial.selected = [...new Set(saved.selected.filter((s) => Object.hasOwn(SUPPLIES, s)))].slice(0, 2);
    if (saved.finds && typeof saved.finds === "object" && !Array.isArray(saved.finds)) initial.finds = saved.finds;
    if (Array.isArray(saved.entries)) initial.entries = saved.entries.filter((s) => typeof s === "string").slice(0, 12);
    if (Number.isInteger(saved.photoCount) && saved.photoCount >= 0) initial.photoCount = saved.photoCount;
    const trip = saved.expedition;
    if (trip && trip.to !== "home" && Object.hasOwn(PLACES, trip.to) && Number.isFinite(trip.due)) initial.expedition = trip;
  } catch {
    // A restricted browser or invalid saved data can still run this session.
  }
  return initial;
}

const state = load();
let active = false;
let sendMode = false;
let lens = 0;
let firing = false;
let focus = { x: 192, y: 108 };
let pointer = null;
let actor = actorFor(state.scene);
let actionPoseUntil = -1;
let actionPose = "";
let last = 0;
let lastFrame = 0;
let clock = 0;
let sceneSince = 0;
let lightSince = 0;
let paintedTime = 0;
let albumUrls = [];
let temporaryPhotos = [];
let albumRevision = 0;
let toastTimer = 0;
let reportedStorage = false;
let audio = null;
let useSound = false;
let ambience = null;

function actorFor(scene) {
  const [x, y] = PLACES[scene].walk[0];
  return { x, y, tx: x, ty: y, facing: 1, pose: "idle", next: 8, index: 0, walkUntil: 0 };
}

function save() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(state));
  } catch {
    if (!reportedStorage) {
      reportedStorage = true;
      notify("Browser storage is unavailable. Keep this tab open to keep your progress.");
    }
  }
}

const db = new Promise((resolve) => {
  if (!globalThis.indexedDB) { resolve(null); return; }
  try {
    const request = indexedDB.open("somewhere-on-film-photos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("prints", { keyPath: "id", autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  } catch {
    resolve(null);
  }
});

async function storePhoto(photo) {
  const conn = await db;
  if (conn) {
    const succeeded = await new Promise((resolve) => {
      const tx = conn.transaction("prints", "readwrite");
      tx.objectStore("prints").add(photo);
      tx.oncomplete = () => resolve(true);
      tx.onabort = tx.onerror = () => resolve(false);
    });
    if (succeeded) return true;
  }
  temporaryPhotos.push({ ...photo, id: `visit-${temporaryPhotos.length}` });
  return false;
}

async function retrievePhotos() {
  const conn = await db;
  if (!conn) return [...temporaryPhotos];
  const stored = await new Promise((resolve) => {
    const request = conn.transaction("prints").objectStore("prints").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve([]);
  });
  return stored.concat(temporaryPhotos);
}

function updateText(id, value) {
  const target = element(id);
  if (target) target.textContent = value;
}

function speak(line) {
  if (story) {
    story.textContent = line;
    story.dataset.speaker = "Mira";
  }
}

function notify(line) {
  const target = element("toast");
  if (!target) return;
  clearTimeout(toastTimer);
  target.textContent = line;
  target.hidden = false;
  toastTimer = setTimeout(() => { target.hidden = true; }, 4000);
}

function updateHud() {
  const location = PLACES[state.scene];
  const i = LIGHTS.indexOf(state.light);
  updateText("place-name", location.name);
  updateText("place-note", location.note);
  updateText("scene-label", location.label);
  updateText("clock", sceneTime());
  updateText("weather", location.weather[i]);
  updateText("light-label", state.light[0].toUpperCase() + state.light.slice(1));
  updateText("film-count", `${state.film} / ${FILM}`);
  updateText("journal-count", state.photoCount);
  if (state.expedition) {
    const seconds = Math.max(0, Math.ceil((state.expedition.due - Date.now()) / 1000));
    updateText("trip-note", `Mira is visiting ${PLACES[state.expedition.to].name} · ${seconds}s`);
  } else {
    updateText("trip-note", state.selected.length ? state.selected.map((s) => SUPPLIES[s].name).join(" · ") : "Room for two small things");
  }
  for (const button of document.querySelectorAll("[data-supply]")) {
    button.setAttribute("aria-pressed", String(state.selected.includes(button.dataset.supply)));
  }
  for (const button of document.querySelectorAll("[data-light]")) {
    button.setAttribute("aria-pressed", String(button.dataset.light === state.light));
  }
  for (const button of document.querySelectorAll('[data-destination="home"]')) {
    if (!button.closest("dialog")) button.hidden = state.scene === "home";
  }
  if (state.expedition) {
    updateText("mira-status", "Out for a walk");
  }
}

function sceneTime() {
  const [hour, minute] = PLACES[state.scene].times[LIGHTS.indexOf(state.light)].split(":").map(Number);
  const current = (hour * 60 + minute + Math.floor((clock - lightSince) / 18)) % 1440;
  return [Math.floor(current / 60), current % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

function rectangle() {
  const { width, height } = LENSES[lens];
  return {
    x: Math.min(WIDTH - width, Math.max(0, Math.round(focus.x - width / 2))),
    y: Math.min(HEIGHT - height, Math.max(0, Math.round(focus.y - height / 2))),
    width, height,
  };
}

function subjectAt(rect) {
  if (state.scene === "station") {
    const train = stationTrainBounds(paintedTime);
    if (train && rect.y + rect.height > 132 && rect.y < 124 &&
        Math.min(train[1], rect.x + rect.width) - Math.max(train[0], rect.x) >= 44) {
      return "Passing train";
    }
  }
  const place = PLACES[state.scene];
  const position = place.position;
  if (!position) return null;
  const [x, y] = position;
  if (x > rect.x + 4 && x < rect.x + rect.width - 4 && y > rect.y + 4 && y < rect.y + rect.height - 4) {
    return place.subject;
  }
  return null;
}

function refreshFinder() {
  if (!active || !finder) return;
  const { x, y, width, height } = rectangle();
  for (const [key, value] of Object.entries({ fx: x / WIDTH, fy: y / HEIGHT, fw: width / WIDTH, fh: height / HEIGHT })) {
    finder.style.setProperty(`--${key}`, `${100 * value}%`);
  }
  updateText("finder-hint", LENSES[lens].name);
  const found = subjectAt({ x, y, width, height });
  updateText("finder-subject", found ?? "Move the frame to compose");
  for (const button of document.querySelectorAll("[data-action=zoomout]")) button.disabled = lens === 0;
  for (const button of document.querySelectorAll("[data-action=zoomin]")) button.disabled = lens === LENSES.length - 1;
}

function camera(enabled) {
  active = enabled;
  pointer = null;
  for (const button of document.querySelectorAll("[data-action=camera]")) {
    button.setAttribute("aria-pressed", String(enabled));
  }
  if (finder) finder.hidden = !enabled;
  if (element("finder-hint")) element("finder-hint").hidden = !enabled;
  if (element("camera-tools")) element("camera-tools").hidden = !enabled;
  world.classList.toggle("camera-active", enabled);
  if (enabled && !document.querySelector("dialog[open]")) world.focus({ preventScroll: true });
  refreshFinder();
}

function aim(x, y) {
  focus = { x: Math.max(0, Math.min(WIDTH, x)), y: Math.max(0, Math.min(HEIGHT, y)) };
  refreshFinder();
}

function changeLens(step) {
  lens = Math.min(LENSES.length - 1, Math.max(0, lens + step));
  refreshFinder();
}

function open(which) {
  const modal = element(`${which}-dialog`);
  if (!modal || modal.open) return;
  const previous = document.querySelector("dialog[open]");
  if (previous) previous.close();
  modal.showModal();
}

function hide() {
  document.querySelector("dialog[open]")?.close();
}

function travel(destination) {
  if (!Object.hasOwn(PLACES, destination)) return;
  if (sendMode && destination !== "home") {
    hide();
    sendMode = false;
    state.expedition = { to: destination, due: Date.now() + 40000 };
    state.scene = "home";
    sceneSince = lightSince = clock;
    actor = actorFor("home");
    camera(false);
    speak("I’m stepping out for a little while. I’ll leave you a postcard.");
    tuneAmbience();
    save();
    updateHud();
    return;
  }
  hide();
  sendMode = false;
  if (state.scene === destination) return;
  const previous = state.scene;
  state.scene = destination;
  sceneSince = lightSince = clock;
  actor = actorFor(destination);
  actor.next = clock + 8;
  camera(false);
  lens = 0;
  aim(192, 108);
  const supplied = state.selected.map((s) => SUPPLIES[s].note).join("; ");
  if (destination === "home") {
    speak(Object.hasOwn(state.finds, previous)
      ? "I’ll put what we found on the shelf. The room looks a little different already."
      : "Home. I’ll leave the bag by the window.");
  } else {
    speak(`${PLACES[destination].welcome}${supplied ? " The bag is packed." : ""}`);
    state.entries.unshift(`${PLACES[destination].name} — Arrived at ${PLACES[destination].times[LIGHTS.indexOf(state.light)]}${supplied ? `. Mira wrote that ${supplied}.` : "."}`);
    state.entries = state.entries.slice(0, 12);
  }
  updateHud();
  tuneAmbience();
  paint();
  save();
}

function checkExpedition() {
  const trip = state.expedition;
  if (!trip) return;
  if (Date.now() < trip.due) {
    updateHud();
    return;
  }
  state.expedition = null;
  const place = PLACES[trip.to];
  state.entries.unshift(`${place.name} — ${place.postcard}`);
  state.entries = state.entries.slice(0, 12);
  const found = collect(trip.to, "From Mira’s postcard");
  speak(`Back from ${place.name}. ${place.postcard}`);
  if (!found) notify(`New postcard from ${place.name}`);
  if (element("journal-dialog")?.open) void renderJournal();
  updateHud();
  save();
}

function collect(scene, origin) {
  if (scene === "home" || state.finds[scene]) return false;
  const place = PLACES[scene];
  state.finds[scene] = { title: place.souvenir, glyph: place.glyph, origin };
  notify(`For the shelf · ${place.souvenir}`);
  return true;
}

function clockLight(value) {
  if (!LIGHTS.includes(value)) return;
  state.light = value;
  lightSince = clock;
  updateHud();
  save();
  paint();
}

function pack(item) {
  if (!Object.hasOwn(SUPPLIES, item)) return;
  if (state.selected.includes(item)) state.selected = state.selected.filter((s) => s !== item);
  else {
    if (state.selected.length === 2) {
      notify("The bag holds two things. Unpack one first.");
      return;
    }
    state.selected.push(item);
  }
  updateHud();
  save();
}

function freezeCanvas(rect) {
  const still = document.createElement("canvas");
  still.width = rect.width;
  still.height = rect.height;
  const printer = still.getContext("2d");
  printer.imageSmoothingEnabled = false;
  printer.drawImage(world, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
  return new Promise((resolve) => still.toBlob(resolve, "image/png"));
}

async function shutter() {
  if (!active || firing) return;
  if (state.film === 0) {
    notify("That roll is finished. Load a fresh roll in the field tools.");
    return;
  }
  firing = true;
  const rect = rectangle();
  const place = PLACES[state.scene];
  const scene = state.scene;
  const time = sceneTime();
  const light = state.light;
  const subject = subjectAt(rect);
  const now = new Date().toISOString();
  const lensName = LENSES[lens].name.split(" · ")[0];
  // Copy before the visible shutter flash or a later animation frame.
  const picture = freezeCanvas(rect);
  sound(920, .10, "triangle");
  world.classList.add("shutter-flash");
  setTimeout(() => world.classList.remove("shutter-flash"), 170);
  try {
    const image = await picture;
    if (!image) {
      notify("This frame could not be developed. Your film is still available.");
      return;
    }
    const durable = await storePhoto({ image, location: place.name, scene, time, light, lens: lensName, subject, date: now, rect });
    state.film--;
    state.photoCount++;
    if (!(subject && collect(scene, "Seen through the viewfinder"))) {
      notify(durable ? "Developed a frame · Open the journal to see it" : "Frame kept for this visit · Export it from the journal");
    }
    if (!durable) speak("This browser could only keep the frame for this visit. You can save it from the journal.");
    if (element("journal-dialog")?.open) void renderJournal();
    save();
    updateHud();
  } finally {
    firing = false;
  }
}

function reload() {
  if (state.film >= FILM) {
    notify("This roll is still fresh.");
    return;
  }
  state.film = FILM;
  updateHud();
  save();
  sound(460, .13, "sine");
  notify("Fresh roll loaded · Eight frames");
}

function makeElement(tag, content, className) {
  const item = document.createElement(tag);
  if (content) item.textContent = content;
  if (className) item.className = className;
  return item;
}

function triggerDownload(blobOrUrl, filename) {
  const object = typeof blobOrUrl === "string" ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const anchor = document.createElement("a");
  anchor.href = object;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  if (typeof blobOrUrl !== "string") setTimeout(() => URL.revokeObjectURL(object), 1000);
}

async function makePostcard(photo) {
  const image = await createImageBitmap(photo.image);
  const print = document.createElement("canvas");
  print.width = 520;
  print.height = 356;
  const p = print.getContext("2d");
  p.imageSmoothingEnabled = false;
  p.fillStyle = "#f1e2c3";
  p.fillRect(0, 0, print.width, print.height);
  p.fillStyle = "#c3906e";
  p.fillRect(13, 13, print.width - 26, print.height - 26);
  p.fillStyle = "#f7ecd0";
  p.fillRect(15, 15, print.width - 30, print.height - 30);
  p.drawImage(image, 28, 27, 464, 261);
  image.close();
  p.fillStyle = "#27273a";
  p.font = "bold 20px monospace";
  p.fillText(photo.location.toUpperCase(), 28, 316);
  p.font = "12px monospace";
  p.fillText("SOMEWHERE ON FILM  /  HAN CHE", 28, 334);
  p.textAlign = "right";
  p.fillText(`${photo.time} · ${photo.lens}`, 491, 334);
  print.toBlob((file) => {
    if (file) triggerDownload(file, `postcard-${photo.scene}-${photo.id}.png`);
  }, "image/png");
}

async function renderJournal() {
  const revision = ++albumRevision;
  const photos = await retrievePhotos();
  if (revision !== albumRevision) return;
  for (const url of albumUrls) URL.revokeObjectURL(url);
  albumUrls = [];
  const page = element("photos");
  if (page) {
    const sorted = photos.sort((a, b) => b.date.localeCompare(a.date));
    const cards = sorted.map((photo) => {
      const url = URL.createObjectURL(photo.image);
      albumUrls.push(url);
      const card = makeElement("article", "", "photo-card");
      const print = makeElement("img", "", "photo-image");
      print.alt = `Pixel photograph of ${photo.subject ?? photo.location}`;
      print.src = url;
      print.width = photo.rect.width;
      print.height = photo.rect.height;
      print.loading = "lazy";
      card.append(print, makeElement("h3", photo.subject ?? photo.location),
        makeElement("p", `${photo.location} · ${photo.time} · ${photo.lens}`));
      const controls = makeElement("div", "", "photo-actions");
      const raw = makeElement("button", "Save frame");
      raw.type = "button";
      raw.addEventListener("click", () => triggerDownload(url, `film-${photo.scene}-${photo.id}.png`));
      const postcard = makeElement("button", "Make postcard");
      postcard.type = "button";
      postcard.addEventListener("click", () => void makePostcard(photo).catch(() => notify("The postcard couldn’t be made.")));
      controls.append(raw, postcard);
      card.append(controls);
      return card;
    });
    page.replaceChildren(...cards);
    if (element("journal-empty")) element("journal-empty").hidden = Boolean(cards.length);
  }
  const collection = element("souvenirs");
  if (collection) {
    const slots = Object.keys(PLACES).filter((key) => key !== "home").map((key) => {
      const found = state.finds[key];
      const card = makeElement("li", "", found ? "souvenir found" : "souvenir");
      const glyph = makeElement("span", found?.glyph ?? "◇", "souvenir-mark");
      glyph.setAttribute("aria-hidden", "true");
      card.append(glyph, makeElement("strong", found?.title ?? PLACES[key].name),
        makeElement("small", found?.origin ?? `Find the ${PLACES[key].subject.toLowerCase()}`));
      return card;
    });
    collection.replaceChildren(...slots);
  }
  const entries = element("entries");
  if (entries) {
    entries.replaceChildren(...state.entries.map((line) => makeElement("li", line)));
    entries.hidden = !state.entries.length;
  }
}

function movement(x, y) {
  actor.tx = Math.min(WIDTH - 14, Math.max(14, x));
  const baseline = PLACES[state.scene].walk[0][1];
  actor.ty = Math.min(baseline + 7, Math.max(baseline - 5, y));
  actor.next = clock + 12;
  actor.pose = "idle";
}

function activity() {
  if (clock < actor.next) return;
  actor.index = (actor.index + 1) % PLACES[state.scene].walk.length;
  const [x, y, pose] = PLACES[state.scene].walk[actor.index];
  actor.tx = x;
  actor.ty = y;
  actor.pose = pose;
  actor.next = clock + (state.scene === "home" ? 12 : 17);
  if (state.scene === "home" && !active && !state.expedition) {
    updateText("mira-status", { write: "Writing a line in her journal", watch: "Watching the window", sit: "Taking a little rest" }[pose]);
  }
}

function drawShelf() {
  if (state.scene !== "home") return;
  const hues = { station: "#cf9d5f", coast: "#75ac9b", rain: "#dd806a" };
  const top = 112;
  let x = 56;
  for (const key of Object.keys(hues)) {
    if (!state.finds[key]) continue;
    ctx.fillStyle = "#262735";
    ctx.fillRect(x - 1, top, 8, 7);
    ctx.fillStyle = hues[key];
    ctx.fillRect(x, top + 1, 6, 5);
    ctx.fillStyle = "#fff2c8";
    ctx.fillRect(x + 1, top + 1, 2, 1);
    x += 11;
  }
}

function paint() {
  ctx.imageSmoothingEnabled = false;
  paintedTime = reduced.matches ? (state.scene === "station" ? 12 : 0) : clock - sceneSince;
  renderScene(ctx, state.scene, paintedTime, state.light);
  drawShelf();
  const present = !state.expedition;
  if (present) {
    const walking = Math.hypot(actor.tx - actor.x, actor.ty - actor.y) > 0.6;
    drawMira(ctx, actor.x, actor.y, reduced.matches ? 0 : clock, actor.facing,
      clock < actionPoseUntil ? actionPose : walking && !reduced.matches ? "walk" : actor.pose);
  }
  if (active) {
    const target = element("finder-subject");
    if (target) {
      const hint = subjectAt(rectangle()) ?? "Move the frame to compose";
      if (target.textContent !== hint) target.textContent = hint;
    }
  }
}

function runLoop(now) {
  requestAnimationFrame(runLoop);
  if (now - lastFrame < 47) return;
  const elapsed = last ? Math.min(0.09, (now - last) / 1000) : 0;
  lastFrame = now;
  last = now;
  clock += elapsed;
  activity();
  const dx = actor.tx - actor.x;
  const dy = actor.ty - actor.y;
  const distance = Math.hypot(dx, dy);
  if (distance > .5) {
    const step = reduced.matches ? distance : Math.min(distance, 35 * elapsed);
    if (Math.abs(dx) > 1) actor.facing = dx < 0 ? -1 : 1;
    actor.x += (dx / distance) * step;
    actor.y += (dy / distance) * step;
  }
  paint();
}

function sound(frequency, duration, type) {
  if (!useSound || !audio) return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.type = type;
  tone.frequency.setValueAtTime(frequency, audio.currentTime);
  tone.frequency.exponentialRampToValueAtTime(frequency * .50, audio.currentTime + duration);
  gain.gain.setValueAtTime(.065, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + duration);
}

function tuneAmbience() {
  if (!ambience) return;
  const [filter, volume] = {
    home: [170, .020],
    station: [420, .013],
    coast: [370, .032],
    rain: [2100, .034],
  }[state.scene];
  const now = audio.currentTime;
  ambience.filter.frequency.setTargetAtTime(filter, now, .28);
  ambience.gain.gain.setTargetAtTime(useSound && !document.hidden ? volume : 0, now, .20);
}

function startAmbience() {
  const noise = audio.createBufferSource();
  const grains = audio.createBuffer(1, Math.round(audio.sampleRate * 3), audio.sampleRate);
  const samples = grains.getChannelData(0);
  let seed = 4901;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  noise.buffer = grains;
  noise.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = .15;
  const gain = audio.createGain();
  gain.gain.value = 0;
  noise.connect(filter).connect(gain).connect(audio.destination);
  noise.start();
  ambience = { filter, gain };
}

function toggleSound() {
  if (!useSound) {
    const AudioEngine = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioEngine) {
      notify("Audio is unavailable in this browser.");
      return;
    }
    audio ||= new AudioEngine();
    void audio.resume().catch(() => notify("The browser didn’t start audio."));
    if (!ambience) startAmbience();
  }
  useSound = !useSound;
  tuneAmbience();
  for (const button of document.querySelectorAll("[data-action=mute]")) {
    button.setAttribute("aria-pressed", String(useSound));
  }
  if (useSound) sound(620, .22, "sine");
  notify(useSound ? "Sound on" : "Sound off");
}

document.addEventListener("visibilitychange", tuneAmbience);

function mapMode(toSend) {
  if (toSend && state.expedition) {
    notify("Mira already has a destination.");
    return;
  }
  sendMode = toSend;
  updateText("map-mode", toSend ? "Choose a destination for Mira’s postcard walk" : "Choose a place to visit");
  open("map");
}

function talk() {
  if (state.expedition) {
    notify("Mira is out. A postcard will be waiting when she returns.");
  } else {
    const words = PLACES[state.scene].hello;
    speak(words[state.tip++ % words.length]);
    actionPose = "watch";
    actionPoseUntil = clock + 1.2;
  }
}

for (const modal of document.querySelectorAll("dialog")) {
  modal.addEventListener("click", (event) => {
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientY < r.top || event.clientX > r.right || event.clientY > r.bottom) modal.close();
  });
}

document.addEventListener("click", (event) => {
  const key = event.target.closest("[data-action],[data-destination],[data-light],[data-supply]");
  if (!key) return;
  const { action, destination, light, supply } = key.dataset;
  if (destination) travel(destination);
  else if (light) clockLight(light);
  else if (supply) pack(supply);
  else if (action === "camera") camera(!active);
  else if (action === "shutter") void shutter();
  else if (action === "zoomin") changeLens(1);
  else if (action === "zoomout") changeLens(-1);
  else if (action === "reload") reload();
  else if (action === "journal") { open("journal"); void renderJournal(); }
  else if (action === "map") mapMode(false);
  else if (action === "send") mapMode(true);
  else if (action === "talk") talk();
  else if (action === "pack") { updateHud(); open("pack"); }
  else if (action === "about") open("about");
  else if (action === "mute") toggleSound();
  else if (action === "close") hide();
});

function eventPoint(e) {
  const bounds = world.getBoundingClientRect();
  return { x: WIDTH * (e.clientX - bounds.left) / bounds.width, y: HEIGHT * (e.clientY - bounds.top) / bounds.height };
}
world.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button > 0) return;
  const { x, y } = eventPoint(event);
  if (!active) {
    if (Math.abs(x - actor.x) < 11 && y > actor.y - 31 && y < actor.y + 3) talk();
    else movement(x, y);
    return;
  }
  event.preventDefault();
  world.setPointerCapture(event.pointerId);
  pointer = event.pointerId;
  aim(x, y);
});
world.addEventListener("pointermove", (event) => {
  if (pointer !== event.pointerId) return;
  const { x, y } = eventPoint(event);
  aim(x, y);
});
for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
  world.addEventListener(end, (event) => {
    if (pointer === event.pointerId) pointer = null;
  });
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat && event.code === "Space") return;
  if (document.querySelector("dialog[open]")) return;
  if (event.target.closest?.("input,textarea,select,[contenteditable]")) return;
  const key = event.key.toLowerCase();
  const control = event.target.closest?.("button,a,[role=button]");
  if (key === "c" || key === "f") camera(!active);
  else if (key === "j") { open("journal"); void renderJournal(); }
  else if (key === "g") mapMode(false);
  else if (active && key === "escape") camera(false);
  else if (active && !control && (key === "enter" || event.code === "Space")) void shutter();
  else if (active && key === "+") changeLens(1);
  else if (active && key === "-") changeLens(-1);
  else if (active && key.startsWith("arrow")) {
    const stride = event.shiftKey ? 16 : 6;
    aim(focus.x + (key === "arrowright" ? stride : key === "arrowleft" ? -stride : 0),
      focus.y + (key === "arrowdown" ? stride : key === "arrowup" ? -stride : 0));
  } else if (!active && event.target === world && key.startsWith("arrow")) {
    const dx = key === "arrowright" ? 14 : key === "arrowleft" ? -14 : 0;
    const dy = key === "arrowdown" ? 4 : key === "arrowup" ? -4 : 0;
    movement(actor.tx + dx, actor.ty + dy);
  } else return;
  event.preventDefault();
});

updateHud();
if (state.scene !== "home" || !story?.textContent.trim()) speak(PLACES[state.scene].welcome);
camera(false);
checkExpedition();
setInterval(() => {
  updateText("clock", sceneTime());
  checkExpedition();
}, 1000);
void retrievePhotos().then((photos) => {
  const count = photos.length;
  if (!firing && count !== state.photoCount) {
    state.photoCount = count;
    updateHud();
    save();
  }
});
paint();
requestAnimationFrame(runLoop);
