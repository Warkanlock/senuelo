"use strict";

// GitHub can redirect the project URL to the inherited domain over HTTP.
if (location.protocol === "http:" && location.hostname === "blog.ignaciobrasca.com") {
  const secure = new URL(location.href);
  secure.protocol = "https:";
  location.replace(secure.href);
}

for (const box of document.querySelectorAll(".codebox")) {
  const code = box.querySelector("code");
  const button = document.createElement("button");
  button.className = "copy";
  button.type = "button";
  button.textContent = "Copy";
  const title = box.querySelector(".code-title");
  button.setAttribute("aria-label", "Copy " + title.textContent);
  const status = document.createElement("span");
  status.className = "sr-only";
  status.setAttribute("role", "status");
  title.append(button, status);
  let reset;
  button.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = "Selected. Press Ctrl or ⌘ + C";
    }
    status.textContent = button.textContent;
    reset = setTimeout(() => {
      button.textContent = "Copy";
      status.textContent = "";
    }, 3500);
  });
}
for (const pre of document.querySelectorAll("pre")) {
  pre.tabIndex = 0;
}
