"use strict";

// GitHub can redirect the project URL to the inherited domain over HTTP.
if (location.protocol === "http:" && location.hostname === "blog.ignaciobrasca.com") {
  const secure = new URL(location.href);
  secure.protocol = "https:";
  location.replace(secure.href);
}

// Render the public byte layout only. No key, code word or encrypted value is needed.
const slots = document.querySelector("#slots");
const labels = document.querySelectorAll(".legend b");
const names = ["nonce", "body", "tag"];

function slotMap() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 370 80");
  const paths = ["", "", ""];
  for (let byte = 0; byte < 296; byte++) {
    const x = (byte % 37) * 10 + 5;
    const y = Math.floor(byte / 37) * 10 + 5;
    paths[byte < 24 ? 0 : byte < 280 ? 1 : 2] += `M${x} ${y}h.01`;
  }
  paths.forEach((data, index) => {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("stroke", `var(--${names[index]})`);
    path.setAttribute("stroke-width", "6.2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("d", data);
    svg.append(path);
  });
  return svg;
}

function selectSlot(index) {
  const base = 4 + index * 296;
  const offsets = [0, 24, 280, 296];
  for (const [i, slot] of Array.from(slots.children).entries()) {
    slot.setAttribute("aria-pressed", String(index === i));
  }
  document.querySelector("#selection").textContent = `Slot ${index}, byte offsets`;
  labels.forEach((label, i) => {
    label.textContent = `${base + offsets[i]}–${base + offsets[i + 1] - 1}`;
  });
}

const diagram = slotMap();
for (let i = 0; i < 4; i++) {
  const slot = document.createElement("button");
  slot.type = "button";
  slot.className = "slot";
  slot.textContent = `Slot ${i}`;
  slot.append(diagram.cloneNode(true));
  slot.addEventListener("click", () => selectSlot(i));
  slots.append(slot);
}
document.querySelector(".hint").hidden = false;
selectSlot(0);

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
