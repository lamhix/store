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
  // index.html#developers shows only those.
  group = tabs.find((tab) => tab.dataset.group && tab.dataset.group.toLowerCase() === location.hash.slice(1))?.dataset.group ?? "";
  // The browser may have kept what was typed.
  if (group) find.value = "";
  show();
  addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== find) {
      e.preventDefault();
      find.focus();
    }
  });
}

// The examples of an extension, played like a film: typed, answered, gone through and
// Enter. Everything happens at its time on one clock, which stands still while it is
// paused or out of sight.
const demo = document.querySelector(".demo");
if (demo) {
  const apps = $$(".demo .app");
  const chips = $$(".chip");
  const button = document.querySelector(".play");
  const lines = apps.map((app) => app.querySelector(".bar span"));
  const texts = lines.map((line) => line.textContent.trim());
  let at = 0;
  let time = 0;
  let steps = [];
  let playing = false;
  let seen = true;
  let last;

  const select = (app, n) => {
    const rows = [...app.querySelectorAll(".row")];
    rows.forEach((row, i) => row.classList.toggle("on", i === n));
    app.querySelector(".keys b").textContent = rows[n]?.dataset.enter ?? "";
  };
  /** The window as it is when all is typed. */
  const whole = (i) => {
    lines[i].textContent = texts[i];
    apps[i].classList.remove("typing", "done");
    select(apps[i], 0);
  };
  const script = (i) => {
    const app = apps[i];
    const letters = [...texts[i]];
    const down = Math.min(2, app.querySelectorAll(".row").length - 1);
    const steps = letters.map((_, n) => [450 + n * 75, () => (lines[i].textContent = letters.slice(0, n + 1).join(""))]);
    let when = 450 + letters.length * 75 + 160;
    steps.push([when, () => app.classList.remove("typing")]);
    when += 900;
    for (let n = 1; n <= down; n++) steps.push([(when += 520), () => select(app, n)]);
    steps.push([
      (when += 1000),
      () => {
        app.classList.add("done");
        app.querySelector(".keys b").textContent = app.querySelector(".row.on")?.dataset.done ?? "";
      },
    ]);
    steps.push([when + 1500, () => start((i + 1) % apps.length)]);
    return steps;
  };
  const start = (i) => {
    at = i;
    time = 0;
    apps.forEach((app, n) => (app.hidden = n !== i));
    chips.forEach((chip, n) => chip.setAttribute("aria-pressed", String(n === i)));
    chips[i].style.setProperty("--gone", 0);
    whole(i);
    steps = playing ? script(i) : [];
    if (!playing) return;
    lines[i].textContent = "";
    apps[i].classList.add("typing");
  };
  const tick = (now) => {
    if (!playing) return;
    if (seen) time += Math.min(now - last, 100);
    last = now;
    const end = steps.at(-1)[0];
    chips[at].style.setProperty("--gone", Math.min(time / end, 1));
    while (steps.length && steps[0][0] <= time) {
      const now = steps;
      steps.shift()[1]();
      // The last one began the next example.
      if (steps !== now) break;
    }
    requestAnimationFrame(tick);
  };
  const play = (on) => {
    playing = on;
    demo.classList.toggle("playing", on);
    button.setAttribute("aria-label", on ? "Pause" : "Play");
    if (!on) return;
    last = performance.now();
    if (!steps.length) start(at);
    requestAnimationFrame(tick);
  };

  button.hidden = false;
  button.addEventListener("click", () => play(!playing));
  chips.forEach((chip, i) => chip.addEventListener("click", () => start(i)));
  new IntersectionObserver(([entry]) => (seen = entry.isIntersecting), { threshold: 0.3 }).observe(demo);
  play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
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
