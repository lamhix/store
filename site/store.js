const $$ = (sel) => [...document.querySelectorAll(sel)];

// Without case, and Arabic in one spelling, as Lamhix compares them.
const fold = (text) =>
  text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();

const find = document.querySelector("#find");
if (find) {
  const show = () => {
    const words = fold(find.value).split(/\s+/);
    let any = false;
    for (const card of $$(".card")) {
      const text = fold(card.dataset.words);
      card.hidden = !words.every((word) => text.includes(word));
      any ||= !card.hidden;
    }
    document.querySelector(".none").hidden = any;
  };
  find.addEventListener("input", show);
  // The browser may have kept what was typed.
  show();
  addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== find) {
      e.preventDefault();
      find.focus();
    }
  });
}

for (const chip of $$(".chip")) {
  chip.addEventListener("click", () => {
    for (const other of $$(".chip")) other.setAttribute("aria-pressed", String(other === chip));
    for (const app of $$(".stage .app")) app.hidden = app.dataset.example !== chip.dataset.example;
  });
}

// The button opens Lamhix, which asks. A page can't tell whether Lamhix is there: when it
// opens, this window is no longer the one in front.
const said = document.querySelector(".said");
if (said) {
  const say = (text) => {
    said.querySelector("span").textContent = text;
    said.classList.add("now");
  };
  document.querySelector("#install").addEventListener("click", (e) => {
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      e.preventDefault();
      return say("Lamhix is for computers: open this page on yours.");
    }
    say("Lamhix opens with it. Press Enter there to install.");
    const left = () => clearTimeout(timer);
    const timer = setTimeout(() => {
      removeEventListener("blur", left);
      say("Lamhix didn’t open? It may not be on this computer yet, or be older than 0.2.0.");
    }, 4000);
    addEventListener("blur", left, { once: true });
  });
}
