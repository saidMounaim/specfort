// Shared behavior: theme toggle, copy buttons for install commands and docs code blocks.
{
  // Theme: the head script already applied the saved choice or the system's; this flips and saves it.
  for (const btn of document.querySelectorAll("[data-theme-toggle]")) {
    btn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
      btn.setAttribute("aria-label", `Switch to ${next === "light" ? "dark" : "light"} theme`);
    });
  }

  async function copy(text, btn) {
    const label = btn.textContent;
    try { await navigator.clipboard.writeText(text.trim()); btn.textContent = "Copied"; }
    catch { btn.textContent = "Select it"; }
    setTimeout(() => (btn.textContent = label), 1600);
  }
  for (const btn of document.querySelectorAll("[data-copy]"))
    btn.addEventListener("click", () => copy(btn.dataset.copy, btn));

  // Wrap every docs code block and give it a Copy button.
  for (const pre of document.querySelectorAll(".doc pre")) {
    const box = document.createElement("div");
    box.className = "codeblock";
    pre.replaceWith(box);
    box.append(pre);
    const b = document.createElement("button");
    b.className = "copy";
    b.type = "button";
    b.textContent = "Copy";
    b.setAttribute("aria-label", "Copy code");
    b.addEventListener("click", () => copy(pre.textContent, b));
    box.append(b);
  }
}
