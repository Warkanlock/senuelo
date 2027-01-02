// The full document, table of contents and permalinks also work without JS.
const index = document.querySelector(".index")
const nav = index.querySelector("nav")
const search = index.querySelector("input")
const clear = index.querySelector(".search button")
const shortcut = index.querySelector("kbd")
const empty = index.querySelector(".search-empty")
const locationLabel = index.querySelector(".current-section")
const matches = document.querySelector("#matches")
const scope = index.querySelector(".scope")
const mobile = matchMedia("(max-width: 56rem)")
// An inline script after the index already folded it on small screens, before first paint.
const fitIndex = () => { index.open = !mobile.matches }
fitIndex()
mobile.addEventListener("change", fitIndex)

let chapter
const contents = [...nav.children]
const sections = [...nav.querySelectorAll("a")].map(link => {
  if (link.matches(".level-1,.level-2")) chapter = link
  const heading = document.getElementById(link.hash.slice(1))
  const text = [heading.textContent.replace(/#$/, "")]
  for (let node = heading.nextElementSibling; node && !/^H[1-6]$/.test(node.tagName); node = node.nextElementSibling) {
    text.push(node.textContent)
  }
  const content = text.join(" ").replace(/\s+/g," ")
  const title = link.textContent
  return {link, chapter, heading, title, name:title.toLowerCase(), content, words:content.toLowerCase()}
})

index.querySelector(".search").hidden = false
let current
let results = sections
// A text search always covers the whole book, including folded subsections.
function outline() {
  const all = scope.getAttribute("aria-expanded")==="true"
  results = sections.filter(({link,chapter})=>{
    link.hidden = !all && link!==chapter && chapter!==current?.chapter
    return !link.hidden
  })
}
scope.addEventListener("click",()=>{
  const all = scope.getAttribute("aria-expanded")!=="true"
  scope.setAttribute("aria-expanded",String(all))
  scope.textContent = all ? "Fold other subsections" : "Show all subsections"
  outline()
})
function filter() {
  const query = search.value.trim().toLowerCase().replace(/\s+/g," ")
  const exact = [], titles = [], mentions = []
  for (const section of sections) {
    const {link, name, words, content} = section
    const start = words.indexOf(query)
    link.lastElementChild?.remove()
    if (name.includes(query)) {
      if (name===query || name.replace(/^[\d.]+\s+/,"")===query) exact.push(section)
      else titles.push(section)
      continue
    }
    if (start < 0) continue
    mentions.push(section)
    // Show why a section matched even when the term is absent from its title.
    if (query.length < 3) continue
    const snippet = document.createElement("small")
    const from = Math.max(0, start - 26)
    const end = start + query.length
    const mark = document.createElement("mark")
    mark.textContent = content.slice(start, end)
    snippet.append(from ? "…" : "", content.slice(from, start), mark,
      content.slice(end, end + 36), end + 36 < content.length ? "…" : "")
    link.append(snippet)
  }
  // Keep keyboard order, reading order and the first Enter destination identical.
  results = [...exact, ...titles, ...mentions]
  if (query) {
    for (const {link} of results) link.hidden = false
    nav.replaceChildren(...results.map(section=>section.link))
  } else {
    nav.replaceChildren(...contents)
    outline()
  }
  const count = results.length
  scope.hidden = !!query
  clear.hidden = !search.value
  shortcut.hidden = !clear.hidden
  empty.hidden = count > 0
  matches.textContent = query ? count + (count === 1 ? " matching section" : " matching sections") : ""
  nav.scrollTop = 0
}
function resetSearch() {
  search.value = ""
  filter()
  search.focus()
}
clear.addEventListener("click", resetSearch)
search.addEventListener("input", filter)
filter()
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  if (event.key === "/" && event.target !== search) {
    event.preventDefault()
    index.open = true
    search.focus()
    search.select()
  } else if (event.key === "Escape" && index.contains(event.target)) {
    event.preventDefault()
    resetSearch()
    if (mobile.matches) {
      index.open = false
      index.querySelector("summary").focus()
    }
  } else if (event.key === "Enter" && event.target === search) {
    event.preventDefault()
    results[0]?.link.click()
  } else if ((event.target === search || nav.contains(event.target)) &&
             (event.key === "ArrowDown" || event.key === "ArrowUp")) {
    event.preventDefault()
    const position = results.findIndex(({link}) => link === event.target)
    const next = position + (event.key === "ArrowDown" ? 1 : -1)
    if (next < 0) search.focus()
    else results[next]?.link.focus()
  }
})
nav.addEventListener("click", event => {
  if (event.target.closest("a") && mobile.matches) index.open = false
})

function update() {
  const boundary = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 8
  // Headings are in reading order. Search live positions so reflow and expanded
  // examples stay accurate without measuring the entire book while scrolling.
  let low = 0, high = sections.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (sections[mid].heading.getBoundingClientRect().top <= boundary) low = mid + 1
    else high = mid
  }
  const section = sections[Math.max(0, low - 1)]
  if (section === current) return
  const newChapter = current?.chapter !== section.chapter
  current?.link.removeAttribute("aria-current")
  current = section
  if (newChapter && !scope.hidden) outline()
  current.link.setAttribute("aria-current", "location")
  locationLabel.textContent = current.title
  if (mobile.matches || search.value || index.contains(document.activeElement)) return
  const item = current.link.getBoundingClientRect()
  const box = nav.getBoundingClientRect()
  if (item.top < box.top || item.bottom > box.bottom) nav.scrollTop += item.top - box.top - box.height/3
}
let scheduled = false
addEventListener("scroll", () => {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(() => { scheduled = false; update() })
}, {passive:true})
addEventListener("load", update)
addEventListener("resize", update)
update()
