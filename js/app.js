import { createAssistant } from "./assistant.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
const money = (n) => currency.format(n);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const dishes = [
  { id: "ramen", name: "Рамен с лесными грибами", type: "Горячее", price: 690, heat: 5, description: "Глубокий грибной бульон, яичная лапша и щедрая горсть вёшенок.", line: "Сначала глоток бульона. Чувствуешь аромат леса?" },
  { id: "punch", name: "Облепиховый пунш", type: "Напитки", price: 350, heat: 4, description: "Мятая облепиха, апельсин и веточка розмарина в горячем настое.", line: "Этот пунш согреет лучше любого пледа!" },
  { id: "pear", name: "Галета с грушей", type: "Десерты", price: 420, heat: 2, description: "Рассыпчатый край, тёплая груша и холодный шарик ванильного мороженого.", line: "Попробуй тёплый край галеты вместе с ванильным мороженым." },
  { id: "trout", name: "Форель с пастернаком", type: "Горячее", price: 890, heat: 4, description: "Румяная корочка, шелковистое пюре и тонкие чипсы пастернака.", line: "У форели самый вкусный кусочек — с хрустящей корочкой." },
  { id: "cocoa", name: "Какао у камина", type: "Напитки", price: 320, heat: 4, description: "Тёмный шоколад, тёплое молоко и облако мягких маршмеллоу.", line: "Я люблю размешивать маршмеллоу, пока они не растают." },
  { id: "mousse", name: "Мусс с брусникой", type: "Десерты", price: 390, heat: 1, description: "Воздушный горький шоколад и сочная северная ягода с кислинкой.", line: "Брусника будит шоколад. К этому муссу просится эспрессо!" }
];
const bases = [
  { name: "Эспрессо", price: 210, color: "#4b251c", cap: "#ca9463" },
  { name: "Какао", price: 260, color: "#89523c", cap: "#eac7a7" },
  { name: "Каркаде", price: 220, color: "#a52647", cap: "#d16983" },
  { name: "Матча", price: 290, color: "#82994e", cap: "#c5dba5" }
];
const temperatures = ["Тёплый", "Горячий", "Очень горячий"];
const toppings = [
  { name: "Маршмеллоу", price: 55, layer: "radial-gradient(ellipse at center,#ffeedd 0 42%,transparent 46%) 0 0 / 23px 15px repeat-x", taste: "Мягкие облачка медленно тают на поверхности." },
  { name: "Пряная корица", price: 25, layer: "radial-gradient(#945237 1.3px,transparent 2px) 0 0 / 5px 4px", taste: "Корица отдаст аромат уже с первым глотком." },
  { name: "Солёная карамель", price: 45, layer: "repeating-linear-gradient(115deg,transparent 0 9px,#bd7435 10px 14px,transparent 16px 21px)", taste: "Капля соли делает карамель ещё насыщеннее." },
  { name: "Кедровый орех", price: 65, layer: "radial-gradient(ellipse,#d6a165 0 33%,transparent 38%) 0 0 / 14px 9px", taste: "Поджаренный кедр оставит ореховое послевкусие." }
];

const prefix = "sever-teplo.v1.";
const fallback = new Map();
let memoryOnly = false;
function read(key, initial) {
  try {
    const raw = memoryOnly ? fallback.get(key) : localStorage.getItem(prefix + key);
    if (raw != null) {
      const value = JSON.parse(raw);
      fallback.set(key, raw);
      return value;
    }
  } catch { /* An unreadable or outdated entry starts with its default. */ }
  return initial;
}
function write(key, value) {
  const raw = JSON.stringify(value);
  fallback.set(key, raw);
  try { if (!memoryOnly) localStorage.setItem(prefix + key, raw); }
  catch {
    memoryOnly = true;
    $("#notice").textContent = "Память браузера недоступна. Выбор сохранится до закрытия страницы.";
  }
}
function locked(key, change) {
  if (!memoryOnly && navigator.locks) return navigator.locks.request(prefix + key, change);
  return Promise.resolve(change());
}
function recipeItem(b, t, g) {
  const base = bases[b];
  const topping = toppings[g];
  return { id: `cup-${b}-${t}-${g}`, name: `${base.name} · ${topping.name.toLowerCase()}`,
    detail: `${temperatures[t]} · 250 мл`, price: base.price + topping.price };
}
function itemFor(key) {
  const match = /^cup-([0-3])-([0-2])-([0-3])$/.exec(key);
  return match ? recipeItem(...match.slice(1).map(Number)) : dishes.find(({ id }) => id === key);
}
function getCart() {
  const saved = read("cart", {});
  return Object.fromEntries(Object.entries(saved || {}).filter(([key, qty]) => itemFor(key) && Number.isInteger(qty) && qty > 0 && qty <= 99));
}
function getFavorites() {
  const saved = read("favorites", []);
  return new Set(Array.isArray(saved) ? saved.filter((id) => dishes.some((dish) => dish.id === id)) : []);
}
let filter = "Все блюда";
const filterNames = ["Все блюда", "Горячее", "Напитки", "Десерты", "Любимое"];
const assistant = createAssistant($("#assistant"), (value) => {
  selectFilter(value);
  $("#menu").scrollIntoView();
  $("#filters [aria-pressed=true]").focus({ preventScroll: true });
});

$("#filters").innerHTML = filterNames.map((name) => `<button type="button" data-filter="${name}">${name}</button>`).join("");
const cards = $("#cards");
cards.innerHTML = dishes.map((dish) => `
  <article class="card" data-dish="${dish.id}">
    <div class="food-photo"><img src="assets/${dish.id}.webp" alt="${dish.name}" loading="lazy" width="512" height="512">
      <button class="fav" aria-label="Любимое блюдо — ${dish.name}" data-fav="${dish.id}"><svg aria-hidden="true"><use href="#heart"/></svg></button></div>
    <div class="food-info"><div class="heat" role="img" aria-label="Уровень тепла ${dish.heat} из 5"><span>Уровень тепла</span>
      ${Array.from({ length: 5 }, (_, i) => `<i class="${i < dish.heat ? "hot" : ""}"></i>`).join("")}</div>
      <h3>${dish.name}</h3><p>${dish.description}</p>
      <div class="food-base"><strong>${money(dish.price)}</strong><button data-add="${dish.id}" aria-label="На поднос — ${dish.name}">На поднос +</button></div>
    </div>
  </article>`).join("");

function selectFilter(value) {
  filter = value;
  const favorites = getFavorites();
  $$("#filters button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
  $$(".card", cards).forEach((card) => {
    const dish = itemFor(card.dataset.dish);
    const favorite = favorites.has(dish.id);
    $(".fav", card).setAttribute("aria-pressed", String(favorite));
    card.hidden = filter !== "Все блюда" && !(filter === "Любимое" ? favorite : dish.type === filter);
  });
  $("#empty-menu").hidden = !!$(".card:not([hidden])", cards);
}
$("#filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (button) selectFilter(button.dataset.filter);
});
$("#special-link").addEventListener("click", () => selectFilter("Напитки"));
function describeDish(event) {
  const card = event.target.closest(".card");
  if (card && !card.contains(event.relatedTarget)) assistant.say(itemFor(card.dataset.dish).line);
}
cards.addEventListener("pointerover", describeDish);
cards.addEventListener("focusin", describeDish);
cards.addEventListener("click", async (event) => {
  const fav = event.target.closest("[data-fav]");
  if (fav) {
    await locked("favorites", () => {
      const favorites = getFavorites();
      const id = fav.dataset.fav;
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      write("favorites", [...favorites]);
    });
    selectFilter(filter);
    if (fav.closest(".card").hidden) $("#filters [aria-pressed=true]").focus();
  }
  const add = event.target.closest("[data-add]");
  if (add) await addItem(add.dataset.add);
});

function renderCart() {
  const entries = Object.entries(getCart());
  const count = entries.reduce((sum, [, qty]) => sum + qty, 0);
  $("#count").textContent = count;
  $("#lines").innerHTML = entries.length ? entries.map(([id, qty]) => {
    const item = itemFor(id);
    return `<div class="cart-line"><div><strong>${item.name}</strong><small>${item.detail || item.type} · ${money(item.price)} за шт.</small></div>
      <div class="qty"><button class="step" data-id="${id}" data-step="-1" aria-label="Убрать одну порцию — ${item.name}">−</button><span>${qty}</span><button class="step" data-id="${id}" data-step="1" aria-label="Ещё одна порция — ${item.name}" ${qty >= 99 ? "disabled" : ""}>+</button></div></div>`;
  }).join("") : "<p>Поднос пока пуст. Загляни в зимнее меню.</p>";
  $("#total").textContent = money(entries.reduce((sum, [id, qty]) => sum + itemFor(id).price * qty, 0));
  $("#finish").disabled = !count;
}
async function changeQuantity(id, amount) {
  return locked("cart", () => {
    const cart = getCart();
    const before = cart[id] || 0;
    const qty = Math.max(0, Math.min(99, before + amount));
    if (qty) cart[id] = qty; else delete cart[id];
    write("cart", cart);
    $("#receipt").textContent = "";
    renderCart();
    return before !== qty;
  });
}
async function addItem(id) {
  const added = await changeQuantity(id, 1);
  const item = itemFor(id);
  assistant.say(added ? `На подносе — ${item.name.toLowerCase()}. Хороший выбор!` : "Уже целых 99 порций на подносе!", "joy");
  const button = $("#open-tray");
  button.classList.remove("bump");
  requestAnimationFrame(() => requestAnimationFrame(() => button.classList.add("bump")));
  $("#notice").textContent = added ? `${item.name} добавлено на поднос.` : "Достигнут предел порций.";
}
const tray = $("#tray");
$("#open-tray").addEventListener("click", () => { renderCart(); tray.showModal(); });
$("#close-tray").addEventListener("click", () => tray.close());
tray.addEventListener("click", (event) => {
  if (event.target === tray && event.clientX < tray.getBoundingClientRect().left) tray.close();
});
$("#lines").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-step]");
  if (!button) return;
  await changeQuantity(button.dataset.id, Number(button.dataset.step));
  ($(`[data-id="${button.dataset.id}"][data-step="${button.dataset.step}"]:enabled`) || $(".step") || $("#close-tray")).focus();
});
$("#finish").addEventListener("click", () => locked("cart", () => {
  const items = Object.entries(getCart());
  if (!items.length) return;
  const sum = items.reduce((total, [id, qty]) => total + itemFor(id).price * qty, 0);
  write("cart", {});
  renderCart();
  $("#receipt").textContent = `Демо-заказ оформлен на ${money(sum)}. Приятного аппетита!`;
}));

const ingredients = [
  { label: "Основа", name: "base", options: bases.map((b) => b.name), initial: 1 },
  { label: "Температура", name: "temperature", options: temperatures, initial: 1 },
  { label: "Топпинг", name: "topping", options: toppings.map((g) => g.name), initial: 0 }
];
$("#ingredients").innerHTML = ingredients.map((group) => `<fieldset><legend>${group.label}</legend><div class="options">
  ${group.options.map((name, i) => `<label class="pill"><input type="radio" name="${group.name}" value="${i}" ${i === group.initial ? "checked" : ""}>${name}</label>`).join("")}</div></fieldset>`).join("");
function recipeValues() { return ingredients.map(({ name }) => Number($("#recipe").elements[name].value)); }
function drawRecipe(speak = false) {
  const [b, t, g] = recipeValues();
  const item = recipeItem(b, t, g);
  const cup = $("#cup");
  cup.style.setProperty("--drink", bases[b].color);
  cup.style.setProperty("--cap", bases[b].cap);
  cup.style.setProperty("--steam", [.15, .55, 1][t]);
  cup.style.setProperty("--garnish", toppings[g].layer);
  $("#cup-caption").textContent = item.name;
  $("#recipe-price").textContent = money(item.price);
  if (speak) assistant.say(`${bases[b].name} и ${toppings[g].name.toLowerCase()}! ${toppings[g].taste}`, "joy");
}
$("#recipe").addEventListener("change", () => drawRecipe(true));
$("#recipe").addEventListener("submit", (event) => { event.preventDefault(); addItem(recipeItem(...recipeValues()).id); });

function switchMode(mode) {
  const day = mode === "day";
  document.documentElement.dataset.mode = day ? "day" : "evening";
  const name = day ? "Морозный день" : "Уютный вечер";
  $("#mode span").textContent = name;
  $("#mode").setAttribute("aria-label", `Режим: ${name}. Переключить атмосферу`);
  $("#mode use").setAttribute("href", day ? "#sun" : "#moon");
  $("#degrees").textContent = day ? "−9°" : "−14°";
  $("#weather-caption").textContent = day ? "Ясное небо над Хибинами" : "Тихий снег в Хибинах";
}
$("#mode").addEventListener("click", () => {
  const mode = document.documentElement.dataset.mode === "day" ? "evening" : "day";
  write("mode", mode);
  switchMode(mode);
});

const zones = [
  { name: "У панорамного окна", seats: ["О1", "О2", "О3", "О4"] },
  { name: "Возле живого камина", seats: ["К1", "К2", "К3"] },
  { name: "Тихий лаунж", seats: ["Л1", "Л2", "Л3"] }
];
const sessions = ["10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];
const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
function dayKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function upcoming() {
  const now = new Date();
  const days = new Map();
  for (let offset = 0; offset < 3; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const times = sessions.filter((time) => offset > 0 || Number(time.slice(0, 2)) * 60 > now.getHours() * 60 + now.getMinutes());
    if (times.length) days.set(dayKey(date), { times, label: ["Сегодня", "Завтра", "Послезавтра"][offset] + ", " + dateLabel.format(date) });
  }
  return days;
}
const daySelect = $("#day");
const timeSelect = $("#time");
let selected = zones[0].seats[0];
let invitationIssued = false;
function bookingKeys() {
  const saved = read("seats", []);
  const today = dayKey(new Date());
  return new Set(Array.isArray(saved) ? saved.filter((key) => typeof key === "string" && key.slice(0, 10) >= today) : []);
}
const seatKey = (day, time, seat) => [day, time, seat].join("/");
function updateAvailability(days, booked) {
  const [day, info] = days.entries().next().value;
  const time = info.times[0];
  const free = zones[0].seats.filter((seat) => !booked.has(seatKey(day, time, seat))).length;
  $("#availability").textContent = `У окна свободно: ${free} из 4 · ${day === dayKey(new Date()) ? "сегодня" : "завтра"} в ${time}`;
}
function refreshHall() {
  const days = upcoming();
  const booked = bookingKeys();
  const day = days.has(daySelect.value) ? daySelect.value : days.keys().next().value;
  const times = days.get(day).times;
  const time = times.includes(timeSelect.value) ? timeSelect.value : times[0];
  daySelect.replaceChildren(...[...days].map(([key, info]) => new Option(info.label, key, false, day === key)));
  timeSelect.replaceChildren(...times.map((label) => new Option(label, label, false, time === label)));
  const available = (seat) => !booked.has(seatKey(day, time, seat));
  if (!selected || !available(selected)) selected = zones.flatMap((zone) => zone.seats).find(available);
  $("#tables").innerHTML = zones.map((zone) => `<div class="zone"><p>${zone.name}</p><div class="zone-row">
    ${zone.seats.map((seat) => `<button type="button" class="seat" data-seat="${seat}" aria-label="${zone.name}, столик ${seat}${available(seat) ? "" : ", занят"}" aria-pressed="${seat === selected}" ${available(seat) ? "" : "disabled"}>${available(seat) ? seat : "×"}</button>`).join("")}</div></div>`).join("");
  const area = zones.find((zone) => zone.seats.includes(selected));
  $("#seat-info").textContent = area ? `${area.name} · столик ${selected}` : "Все столики на этот сеанс заняты. Выбери другое время.";
  $("#reserve-btn").disabled = !selected || invitationIssued;
  updateAvailability(days, booked);
}
function changeSession() {
  invitationIssued = false;
  $("#invitation").textContent = "";
  refreshHall();
}
daySelect.addEventListener("change", changeSession);
timeSelect.addEventListener("change", changeSession);
$("#tables").addEventListener("click", (event) => {
  const button = event.target.closest("[data-seat]");
  if (!button) return;
  selected = button.dataset.seat;
  changeSession();
  $(`[data-seat="${selected}"]`).focus({ preventScroll: true });
});
$("#guest").addEventListener("input", (event) => event.target.setCustomValidity(""));
$("#reserve").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("#guest").value.trim();
  if (!name) {
    $("#guest").setCustomValidity("Введи имя для приглашения.");
    $("#guest").reportValidity();
    return;
  }
  const seat = selected;
  const day = daySelect.value;
  const time = timeSelect.value;
  const zone = zones.find((area) => area.seats.includes(seat));
  if (!zone || invitationIssued) return;
  await locked("seats", () => {
    const booked = bookingKeys();
    const key = seatKey(day, time, seat);
    const valid = upcoming().get(day)?.times.includes(time);
    if (!valid || booked.has(key)) {
      $("#invitation").textContent = "Этот столик уже недоступен. Выбери другой столик или сеанс.";
    } else {
      invitationIssued = true;
      booked.add(key);
      write("seats", [...booked]);
      const date = dateLabel.format(new Date(day + "T12:00:00"));
      $("#invitation").textContent = `${name}, твоё приглашение готово! ${date} в ${time} · ${zone.name} · столик ${seat}. До встречи за чашкой горячего!`;
    }
    refreshHall();
  });
});
let scheduleSignature = JSON.stringify([...upcoming()]);
setInterval(() => {
  const next = JSON.stringify([...upcoming()]);
  if (next !== scheduleSignature) { scheduleSignature = next; refreshHall(); }
}, 15000);
window.addEventListener("storage", (event) => {
  if (event.key && !event.key.startsWith(prefix)) return;
  renderCart();
  selectFilter(filter);
  switchMode(read("mode", "evening"));
  refreshHall();
});

function startSnow() {
  const canvas = $("#snow");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const hero = $(".hero");
  const flakes = Array.from({ length: 40 }, () => ({
    x: Math.random(), y: Math.random(), speed: .014 + Math.random() * .025, radius: .55 + Math.random() * 1.25
  }));
  let width, height, drift = 0, frame = 0, previous = 0, visible = true;
  function size() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function draw(timestamp) {
    const dt = Math.min(.06, (timestamp - previous) / 1000);
    previous = timestamp;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(231,248,255,.48)";
    flakes.forEach((f) => {
      f.y = (f.y + f.speed * dt) % 1;
      f.x = (f.x + (drift * .025 + .004) * dt + 1) % 1;
      ctx.beginPath(); ctx.arc(f.x * width, f.y * height, f.radius, 0, 2 * Math.PI); ctx.fill();
    });
    frame = requestAnimationFrame(draw);
  }
  function run() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !reduced.matches) { previous = performance.now(); frame = requestAnimationFrame(draw); }
    else ctx.clearRect(0, 0, width, height);
  }
  hero.addEventListener("pointermove", (event) => { drift = (event.clientX - hero.getBoundingClientRect().left) / width * 2 - 1; });
  hero.addEventListener("pointerleave", () => { drift = 0; });
  new ResizeObserver(size).observe(hero);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
  reduced.addEventListener("change", run);
  size(); run();
}

selectFilter(filter);
renderCart();
drawRecipe();
refreshHall();
switchMode(read("mode", "evening"));
startSnow();
if (!reduced.matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.remove("will-reveal"); observer.unobserve(entry.target); }
  }));
  $$("[data-reveal]").filter((el) => el.getBoundingClientRect().top > innerHeight).forEach((el) => {
    el.classList.add("will-reveal"); observer.observe(el);
  });
}
