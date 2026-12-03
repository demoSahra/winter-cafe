// States determine the expression, message lifetime and whether advice is open.
const states = {
  idle: { duration: 0 },
  curious: { duration: 3300 },
  joy: { duration: 4200 },
  sleepy: { duration: 4500 },
  advice: { duration: 0 }
};
const advice = [
  ["Напитки", "Согреться за 5 минут"],
  ["Горячее", "Я очень голоден"],
  ["Десерты", "Сладкое к кофе"]
];

export function createAssistant(root, filterMenu) {
  root.innerHTML = `
    <div class="advice" id="advice" hidden><strong>Что тебе подобрать?</strong>
      ${advice.map(([filter, title]) => `<button type="button" data-filter="${filter}">${title}</button>`).join("")}</div>
    <p class="bubble" role="status" hidden></p>
    <button class="toy" aria-label="Чайник, помощник по меню" aria-haspopup="true" aria-controls="advice" aria-expanded="false">
      <svg viewBox="0 0 84 80" aria-hidden="true"><defs><linearGradient id="enamel" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#f8e9be"/><stop offset="1" stop-color="#91acaa"/></linearGradient></defs>
        <g class="toy-body" stroke="#293b42" stroke-width="2.4" stroke-linejoin="round">
          <path d="M56 31c22-14 28 17 6 19l-2-7c13-2 12-15 0-7z" fill="#d2a56d"/>
          <path d="M28 37 10 29l-4 3 12 20 12 2z" fill="#c6c7ad"/>
          <path d="M27 27q15-9 30 0l8 24q2 15-21 16-26 1-24-15z" fill="url(#enamel)"/>
          <path d="M26 27q2-9 15-10l1-4h5l1 5q11 1 13 9z" fill="#e1ae6e"/>
          <path d="M29 56q15 6 31-1l-1 6q-16 7-31 0z" fill="#dc794f"/>
          <path d="m51 61 5 10 6-4-5-8" fill="#d88965"/>
          <path d="M32 65v5m17-4v5" stroke="#d7bb96" stroke-width="4" stroke-linecap="round"/>
          <g class="pupils" fill="#27393c" stroke="none"><circle cx="34" cy="39" r="3.1"/><ellipse class="eye-right" cx="49" cy="39" rx="3.1" ry="3.1"/></g>
          <path d="M39 46q4 4 8-1" fill="none" stroke-linecap="round"/>
          <g class="tea-arm"><path d="M61 49q13 4 6 12" fill="none" stroke="#899d9c" stroke-width="4"/><path d="M57 54h12l-2 9h-8z" fill="#d9885c"/></g>
        </g></svg></button>`;
  const toy = root.querySelector(".toy");
  const bubble = root.querySelector(".bubble");
  const panel = root.querySelector(".advice");
  let resetTimer;
  let idleTimer;

  function transition(next, message = "") {
    clearTimeout(resetTimer);
    root.dataset.state = next;
    panel.hidden = next !== "advice";
    toy.setAttribute("aria-expanded", String(!panel.hidden));
    bubble.hidden = !message;
    bubble.textContent = message;
    if (states[next].duration) resetTimer = setTimeout(() => transition("idle"), states[next].duration);
  }

  function activity() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (panel.hidden && !document.hidden && !document.querySelector("dialog[open]")) {
        transition("sleepy", "Пока ты выбираешь, я глотну какао.");
      }
    }, 26000);
  }
  toy.addEventListener("click", () => {
    transition(panel.hidden ? "advice" : "idle");
    if (!panel.hidden) panel.querySelector("button").focus();
  });
  panel.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    filterMenu(button.dataset.filter);
    transition("joy", "Вот что я бы выбрал сегодня!");
  });
  document.addEventListener("pointerdown", (event) => {
    activity();
    if (!panel.hidden && !root.contains(event.target)) transition("idle");
  });
  document.addEventListener("keydown", (event) => {
    activity();
    if (event.key === "Escape" && !panel.hidden) { transition("idle"); toy.focus(); }
  });
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const rect = toy.getBoundingClientRect();
    const angle = Math.atan2(event.clientY - rect.top - rect.height / 2, event.clientX - rect.left - rect.width / 2);
    toy.style.setProperty("--eye-x", Math.cos(angle) * 1.8 + "px");
    toy.style.setProperty("--eye-y", Math.sin(angle) * 1.8 + "px");
  }, { passive: true });
  transition("idle");
  activity();
  return {
    say(message, emotion = "curious") {
      if (!panel.hidden || (emotion === "curious" && root.dataset.state === "joy")) return;
      activity();
      transition(emotion, message);
    }
  };
}
