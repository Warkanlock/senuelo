// The full document, table of contents and permalinks also work without JS.
const index = document.querySelector(".index")
const nav = index.querySelector("nav")
const search = index.querySelector("input")
const matches = document.querySelector("#matches")
const mobile = matchMedia("(max-width: 56rem)")
const fitIndex = () => { index.open = !mobile.matches }
fitIndex()
mobile.addEventListener("change", fitIndex)

const sections = [...nav.querySelectorAll("a")].map(link => {
  const heading = document.getElementById(link.hash.slice(1))
  const text = [heading.textContent]
  for (let node = heading.nextElementSibling; node && !/^H[1-6]$/.test(node.tagName); node = node.nextElementSibling) {
    text.push(node.textContent)
  }
  return {link, heading, words:text.join(" ").toLowerCase().replace(/\s+/g," ")}
})

index.querySelector(".search").hidden = false
function filter() {
  const query = search.value.trim().toLowerCase()
  let count = 0
  for (const {link, words} of sections) {
    link.hidden = !words.includes(query)
    if (!link.hidden) count++
  }
  matches.textContent = query ? count + (count === 1 ? " matching section" : " matching sections") : ""
  nav.scrollTop = 0
}
search.addEventListener("input", filter)
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === "/" && event.target !== search) {
    event.preventDefault()
    index.open = true
    search.focus()
    search.select()
  } else if (event.key === "Escape" && index.contains(event.target)) {
    search.value = ""
    filter()
    if (mobile.matches) index.open = false
    index.querySelector("summary").focus()
  } else if (event.key === "Enter" && event.target === search) {
    nav.querySelector("a:not([hidden])")?.click()
  }
})
nav.addEventListener("click", event => {
  if (event.target.closest("a") && mobile.matches) index.open = false
})

let current
function update() {
  const boundary = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 8
  const section = sections.findLast(s => s.heading.getBoundingClientRect().top <= boundary) || sections[0]
  if (section === current) return
  current?.link.removeAttribute("aria-current")
  current = section
  current.link.setAttribute("aria-current", "location")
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
update()
