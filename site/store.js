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
  const FEW = 6;
  const groups = document.querySelector(".groups");
  const tabs = $$(".tabs button");
  let group = "";
  const show = () => {
    const words = fold(find.value).split(/\s+/).filter(Boolean);
    let any = false;
    for (const section of $$(".group")) {
      const here = !group || section.dataset.group === group;
      let shown = 0;
      for (const card of section.querySelectorAll(".card")) {
        const fits = here && words.every((word) => fold(card.dataset.words).includes(word));
        // All of them only when asked for.
        card.hidden = !fits || (!words.length && !group && shown >= FEW);
        if (fits) shown++;
      }
      section.hidden = !shown;
      any ||= shown > 0;
    }
    for (const more of $$(".more")) more.hidden = Boolean(group);
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.group === group));
    groups.classList.toggle("flat", words.length > 0);
    document.querySelector(".stars").hidden = words.length > 0 || Boolean(group);
    document.querySelector(".none").hidden = any;
  };
  find.addEventListener("input", () => {
    // A search is for all of them.
    group = "";
    show();
  });
  for (const button of [...tabs, ...$$(".more")]) {
    button.addEventListener("click", () => {
      group = button.dataset.group;
      find.value = "";
      show();
      if (button.matches(".more")) {
        document.querySelector(".tabs").scrollIntoView({ block: "center" });
        tabs.find((tab) => tab.dataset.group === group)?.focus({ preventScroll: true });
      }
    });
  }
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

const copy = document.querySelector("#copy");
if (copy) {
  const wish = document.querySelector("#wish");
  const copied = document.querySelector("#copied");
  const before = copied.textContent;
  // add.html#ai is a way straight to it.
  if (location.hash === "#ai") document.querySelector("#by-ai").checked = true;
  for (const idea of document.querySelectorAll("#ideas button")) {
    idea.addEventListener("click", () => {
      wish.value = idea.innerText.split("\n").pop();
      wish.focus();
    });
  }
  wish.addEventListener("input", () => (copied.textContent = before));
  copy.addEventListener("click", async () => {
    const what = wish.value.trim();
    if (!what) {
      copied.textContent = "Say what it should do first";
      return wish.focus();
    }
    const text = `Make me an extension for Lamhix. First read ${new URL("skill.md", location.href)} and follow it.\n\nWhat it should do: ${what}`;
    try {
      await navigator.clipboard.writeText(text);
      copied.textContent = "Copied. Now paste it to your assistant";
    } catch {
      // Not allowed here: they can copy it by hand.
      wish.value = text;
      wish.select();
      copied.textContent = "Copy the text above, and paste it to your assistant";
    }
  });
}
