// Behavior shared by both pages: theme, copy buttons, mobile menu.
{
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const paint = () => { themeColor.content = getComputedStyle(document.body).backgroundColor; };
  paint();

  // The head script applied the saved choice or the system's. This flips and saves it.
  for (const btn of document.querySelectorAll("[data-theme-toggle]")) {
    const label = () => btn.setAttribute("aria-label", `Switch to ${root.dataset.theme === "light" ? "dark" : "light"} theme`);
    label();
    btn.addEventListener("click", () => {
      const next = root.dataset.theme === "light" ? "dark" : "light";
      const apply = () => { root.dataset.theme = next; label(); paint(); };
      try { localStorage.setItem("theme", next); } catch {}
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply);
      else apply();
    });
  }

  function selectText(el) {
    const range = document.createRange();
    range.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }
  function copyButton(btn, source) {
    let timer;
    btn.addEventListener("click", async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(source.textContent.trim()); }
      catch { ok = false; selectText(source); }
      btn.textContent = ok ? "Copied" : "Press Cmd/Ctrl+C";
      btn.classList.toggle("ok", ok);
      clearTimeout(timer);
      timer = setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("ok"); }, ok ? 1600 : 4000);
    });
    btn.setAttribute("aria-live", "polite");
  }
  for (const btn of document.querySelectorAll("[data-copy]")) copyButton(btn, btn.parentElement.querySelector("code"));

  // Docs code blocks get a Copy button.
  for (const pre of document.querySelectorAll(".doc pre")) {
    const box = document.createElement("div");
    box.className = "codeblock";
    pre.replaceWith(box);
    const btn = document.createElement("button");
    btn.className = "copy";
    btn.type = "button";
    btn.textContent = "Copy";
    box.append(pre, btn);
    copyButton(btn, pre);
  }

  // A link inside the mobile menu closes it.
  for (const menu of document.querySelectorAll("[popover]"))
    menu.addEventListener("click", (e) => { if (e.target.closest("a") && menu.matches(":popover-open")) menu.hidePopover(); });

  // Boxes that scroll sideways must be reachable by keyboard.
  const reach = () => {
    for (const el of document.querySelectorAll("pre, .scroll-x")) {
      if (el.scrollWidth > el.clientWidth + 1) el.tabIndex = 0; else el.removeAttribute("tabindex");
    }
  };
  reach();
  addEventListener("resize", reach);
  document.fonts?.ready.then(reach);
}
