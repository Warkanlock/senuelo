// Exercise the exact prerendered page and production bundle without network access.
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import test from "node:test"
import assert from "node:assert/strict"
import { Window } from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist")
const source = path => readFileSync(path, "utf8").trim()
const page = source(join(root, "explorer.html"))
const fixture = JSON.parse(source("verify-email/src/email.json"))
const samples = [...JSON.parse(source("samples.json")), fixture]
const sdk = await import(pathToFileURL(join(root, "senuelo.mjs")))
const win = new Window({url: "https://example.invalid/senuelo/", settings: {
  disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true
}})
const {document} = win
document.write(page)
const element = selector => {
  const el = document.querySelector(selector)
  assert.ok(el, "Missing " + selector)
  return el
}
// Reassemble cells in reading order, independent of how the SVG groups them by shade.
function checkStack(record) {
  const bytes = Buffer.from(record, "hex")
  assert.equal(bytes[3], 2)
  assert.equal(bytes.length, 5+296*(bytes[4]+1))
  for (let slot = 0; slot <= bytes[4]; slot++) {
    const cells = new Map()
    for (let tone = 0; tone < 4; tone++) {
      const path = element(`.stack [data-layer="${slot}"] path[data-tone="${tone}"]`)
      for (const [,x,y] of path.getAttribute("d").matchAll(/M(-?\d+) (-?\d+)h9v9h-9Z/g)) {
        const column = (Number(x)+98)/11, row = (Number(y)+98)/11
        for (const n of [column,row]) assert.ok(Number.isInteger(n) && n >= 0 && n < 18)
        assert.ok(![column,row].every(n => n === 0 || n === 17), "Cell overlaps a registration point")
        assert.ok(![column,row].every(n => n >= 5 && n <= 12), "Cell overlaps the central recess")
        const position = row*18 + column
        assert.ok(!cells.has(position), "Overlapping cells in slot " + slot)
        cells.set(position, tone)
      }
    }
    assert.equal(cells.size, 256)
    const start = 5 + slot*296 + 24
    const tones = [...cells.keys()].sort((a,b) => a-b).map(position => cells.get(position))
    assert.deepEqual(tones, Array.from(bytes.subarray(start,start+256), byte => byte >> 6))
  }
}

test("JavaScript opens the reference implementation’s saved records", () => {
  const bytes=hex=>Uint8Array.from(Buffer.from(hex,"hex"))
  const text=hex=>Buffer.from(hex,"hex").toString("utf8")
  for (const sample of samples) {
    const key=bytes(sample.key), context=text(sample.context), reference=bytes(sample.code)
    assert.deepEqual(sdk.lookup(key,context,reference),bytes(sample.token))
    assert.equal(sdk.open(key,context,reference,bytes(sample.record)),text(sample.value))
  }
})

test("the record explorer and bundle omit all sample master keys", () => {
  const bundle = source(join(root, "site.js"))
  for (const sample of samples) {
    assert.equal(page.includes(sample.key), false)
    assert.equal(bundle.includes(sample.key), false)
  }
})

test("The explorer supplies the exact runnable example without an account", () => {
  assert.equal(element("#start .sample-source pre code").textContent,source("example.mjs"))
  assert.ok(element("#start .language-javascript .hljs-keyword"))
  assert.equal(source(join(root,"example.mjs")),source("example.mjs"))
  assert.ok(source("../README.md").includes(source("example.mjs")))
  assert.equal(element("#start a[download]").getAttribute("href"), "./senuelo.mjs")
  assert.equal(element('meta[property="og:title"]').content, document.title)
  assert.doesNotMatch(page,/cargo run|verify-email|Customer 42|Download Rust|use test data|demo_\d{4}/i)
})

test("The decoy walkthrough explains placement and storage before scripts run", () => {
  const steps = Array.from(document.querySelectorAll("#flow .steps li"), step => step.textContent)
  assert.equal(steps.length, 4)
  assert.match(steps[0], /1 in 4.*in order/)
  assert.match(steps[1], /same space.*label/)
  assert.match(steps[2], /second table.*in one row/)
  assert.match(steps[3], /checks all 4 slots/)
  assert.equal(element(".placement-demo").dataset.stage, "field")
})

test("The explorer shows both layouts and links to the guides for FAQs and measurements", () => {
  assert.equal(element("#storage [data-size=packed]").textContent,"1,253 B")
  assert.equal(element("#storage [data-size=rows]").textContent,"1,344 B")
  assert.equal(document.querySelector(".questions, #benchmarks table"),null)
  const guide = new win.DOMParser().parseFromString(source(join(root,"guides.html")), "text/html")
  for (const id of ["limits","decoy-costs","benchmarks","workloads"]) {
    const target=id==="limits"?"faq":id
    assert.equal(element("a#"+id).getAttribute("href"),"./guides.html#"+target)
    assert.ok(guide.getElementById(target))
  }
  const topics=guide.querySelectorAll('#faq [role=tabpanel]')
  assert.equal(topics.length,3)
  for (const panel of topics) {
    const items=panel.querySelectorAll('[data-slot=accordion-item]')
    assert.ok(items.length>=5)
    for (const item of items) assert.ok(item.querySelector('[data-slot=accordion-content] p')?.textContent)
  }
  assert.ok(guide.querySelector('#faq a[href="./spec/#95-versioning"]'))
  assert.ok(guide.querySelector('#faq a[href="./guides.html#configurable"]'))
  assert.ok(element('#start a[href="./guides.html#configurable"]'))
  assert.ok(guide.querySelector('#faq a[href="./guides.html#javascript"]'))
})

test("The guides lead readers to the interactive comparison and the editable demo", () => {
  const guide = new win.DOMParser().parseFromString(source(join(root,"guides.html")), "text/html")
  const costs = guide.querySelector('#benchmarks table[aria-label="Per-field cost by decoy count"]')
  assert.ok(costs)
  // Three decoys use the same five-byte header as every selectable count.
  assert.equal(costs.querySelector("thead th:nth-child(2)").textContent, "3 decoys")
  assert.equal(costs.querySelector("tbody td").textContent, "1,189 B")
  const demo = guide.querySelector('#faq a[href$="#storage"]')
  assert.ok(demo, "Missing decoy count demo")
  const url = new URL(demo.getAttribute("href"), "https://example.invalid/senuelo/guides.html")
  assert.equal(url.pathname, "/senuelo/explorer.html")
  assert.ok(element(url.hash).querySelector("form.try"))
})

test("The page has unique IDs and working fragment links", () => {
  const ids = new Set()
  for (const node of document.querySelectorAll("[id]")) {
    assert.doesNotMatch(node.id, /\s/)
    assert.ok(!ids.has(node.id), "Duplicate ID " + node.id)
    ids.add(node.id)
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const target = link.getAttribute("href").slice(1)
    assert.ok(ids.has(target), "Missing fragment target #" + target)
  }
})

test("The live demo stores the right reference, slots and token, then reveals only after open", async t => {
  for (const name of ["window","document","location","navigator","Node","HTMLElement","HTMLInputElement","MutationObserver",
                      "CustomEvent","Event","NodeFilter","getComputedStyle","requestAnimationFrame","cancelAnimationFrame"]) {
    Object.defineProperty(globalThis, name, {value: win[name], configurable: true})
  }
  const errors = []
  win.addEventListener("error", event => errors.push(event.message))
  t.after(() => win.close())
  await import(pathToFileURL(join(root, "site.js")))
  const waitFor = check => t.waitFor(check, {interval:5, timeout:2000})
  await waitFor(() => assert.equal(element('#use-cases [role="tablist"]').tabIndex, 0))
  const submit = ()=>element("form.try").dispatchEvent(new win.Event("submit",{bubbles:true,cancelable:true}))
  const worker=()=>element("#use-cases .worker-result")
  const queue=id=>assert.deepEqual(JSON.parse(element("#use-cases .queue-payload").textContent),{order_id:id})
  function checkHidden(values) {
    for (const area of ["#flow","#use-cases",".stack figcaption"]) {
      const content=element(area).textContent
      for (const value of values) assert.ok(!content.includes(value), "Exposed a stored input in "+area)
    }
  }

  // Use fresh draws here so a second write cannot masquerade as a retry.
  const pickup=["+12025550142","+12025550173","+12025550126","+12025550191"]
  assert.deepEqual([...document.querySelectorAll(".input-values code")].map(el=>el.textContent),pickup)
  assert.equal(worker().dataset.outcome,"idle")
  queue(84)
  let storedIds
  for (const attempt of ["other","match","other","match"]) {
    element(`#use-cases [data-attempt="${attempt}"]`).click()
    await waitFor(()=>assert.equal(worker().dataset.outcome,attempt==="match"?"opened":"miss"))
    queue(attempt==="other"?85:84)
    const ids=element("#use-cases .stores").textContent.match(/[0-9a-f]{8}…[0-9a-f]{8}/g)
    assert.equal(ids?.length,2)
    storedIds ??= ids
    assert.deepEqual(ids,storedIds)
    if (attempt==="other") checkHidden(pickup)
    else assert.ok(worker().textContent.includes(pickup[0]))
  }
  submit()
  await waitFor(()=>assert.equal(worker().dataset.outcome,"idle"))
  assert.equal(element("#secret").value,pickup[0])
  assert.equal(document.querySelector("#result"),null)

  // Mock only the platform draws in this process. No public random-input hook.
  let position=0, write=0
  t.mock.method(crypto,"getRandomValues",target=>{
    for(let i=0;i<target.length;i++) target[i]=i
    if(target.length===1) target[0]=position
    // Reproduce the expected primary write and give the second field a distinct reference.
    if(target.length===32) write=0
    if(target.length>32) target[0]=write++
    return target
  })
  const chooser=element(".chooser select")
  const contexts=["tenant/7/order/84/pickup-phone","tenant/7/deploy/16/token","tenant/7/member/28/id","tenant/7/alert/31/email"]
  assert.deepEqual([...chooser.options].map(option=>option.textContent),["Pickup phone","API token","Member ID","Email"])
  for (position=0;position<4;position++) {
    const picker=element(".chooser select")
    picker.value=String(position)
    picker.dispatchEvent(new win.Event("change",{bubbles:true}))
    await waitFor(()=>assert.equal(element(".chooser select").value,picker.value))
    const text=element("#secret").value
    const context=contexts[position]
    const labels=["Real value","Decoy 1","Decoy 2","Decoy 3"]
    assert.deepEqual([...document.querySelectorAll(".input-values dt")].map(el=>el.textContent),labels)
    const [real,...decoys]=[...document.querySelectorAll(".input-values code")].map(el=>el.textContent)
    assert.equal(real,text)
    const saved=sdk.sealV2(sdk.generateKey(),context,text,decoys)
    const short=bytes=>Buffer.from(bytes).toString("hex").replace(/^(.{8}).*(.{8})$/,"$1…$2")
    submit()
    await waitFor(()=>assert.equal(element("#result").textContent,short(saved.reference)))
    assert.equal(worker().dataset.outcome,"stored")
    const stores=element("#use-cases .stores").textContent
    assert.ok(stores.includes(short(saved.reference)) && stores.includes(short(saved.token)))
    assert.equal(document.querySelectorAll(".slot-picks button").length,4)
    assert.equal(document.querySelector(".input-values"),null)
    assert.equal(document.querySelectorAll("#slots .stripe").length,4)
    assert.equal(document.querySelector("#slots [data-real]"),null)
    assert.equal(document.querySelector("#slots .record-values code"),null)
    assert.deepEqual([...document.querySelectorAll(".slot-picks b")].map(el=>el.textContent),Array(4).fill("Encrypted"))
    checkHidden([text,...decoys])
    checkStack(Buffer.from(saved.record).toString("hex"))

    // The worker fetches exactly this field's IDs from two mixed constellations.
    const group=element("#value-rows")
    const expectedIds=sdk.rowIdsV2(sdk.generateKey(),context,saved.reference,3).map(short)
    const shown=()=>[...group.querySelectorAll(".rows-copy tbody tr")].map(tr=>tr.textContent)
    assert.equal(shown().length,8)
    const before=shown()
    assert.equal(group.querySelectorAll("[data-fetched]").length,0)
    element('#value-rows [data-read="complete"]').click()
    await waitFor(()=>assert.equal(group.querySelectorAll("[data-fetched]").length,4))
    for (const tr of group.querySelectorAll("[data-fetched]")) {
      const [id,slot]=Array.from(tr.querySelectorAll("code"),el=>el.textContent)
      const i=expectedIds.indexOf(id)
      assert.ok(i>=0)
      assert.equal(slot,short(saved.record.slice(5+i*296,5+(i+1)*296)))
    }
    element("#value-rows [data-reset]").click()
    await waitFor(()=>assert.equal(group.querySelectorAll("[data-fetched]").length,0))
    assert.deepEqual(shown(),before)
    for(const layout of ["packed","rows"]) {
      element('#value-rows [data-layout="'+layout+'"]').click()
      await waitFor(()=>assert.equal(shown().length,layout==="packed"?1:8))
      assert.equal(element(".rows-reference").textContent,short(saved.reference))
      if(layout==="packed") assert.equal(shown()[0],short(saved.token)+short(saved.record))
      element('#value-rows [data-read="omit"]').click()
      await waitFor(()=>assert.ok(group.querySelector('[data-outcome="failed"]')))
      assert.equal(group.querySelectorAll("[data-fetched]").length,0)
      checkHidden([text,...decoys])
    }

    submit()
    await waitFor(()=>assert.equal(element("#result").textContent,text))
    assert.equal(worker().dataset.outcome,"opened")
    assert.ok(worker().textContent.includes(text))
    const choices=Array.from(document.querySelectorAll(".slot-picks button"))
    const expected=[...decoys]
    expected.splice(position,0,text)
    const roles=labels.slice(1)
    roles.splice(position,0,labels[0])
    assert.deepEqual([...document.querySelectorAll("#slots dd span")].map(el=>el.textContent),roles)
    assert.deepEqual([...document.querySelectorAll("#slots dd code")].map(el=>el.textContent),expected)
    assert.equal(element('#slots [data-real="true"] dt').textContent,"Slot "+position)
    assert.equal(choices[position].getAttribute("aria-pressed"),"true")
    for (const [i,button] of choices.entries()) {
      assert.equal(button.querySelector("b").textContent,roles[i])
      assert.equal(button.querySelector("code").textContent,expected[i])
      button.click()
      const start=5+296*i+24
      await waitFor(()=>assert.equal(element(".hex-map").getAttribute("aria-valuenow"),String(start+3)))
      assert.equal(element(".hex-map").querySelectorAll("use").length,256)
      assert.equal(element(".byte-path > code").textContent,expected[i])
      assert.equal(element(".placement-note strong").textContent,"slot "+position)
      const hex="0x"+saved.record[start+3].toString(16).padStart(2,"0")
      assert.ok(element(".byte-path").textContent.includes(hex))
    }
    // The snapshot view must show the very same stored bytes, with no live annotations.
    element("#slots .show-copy").click()
    await waitFor(()=>assert.equal(element("#slots").dataset.stage,"stored"))
    assert.deepEqual([...document.querySelectorAll(".snapshot-values code")].map(el=>el.textContent),
      [short(saved.reference),short(saved.token)])
    checkStack(Buffer.from(saved.record).toString("hex"))
    checkHidden(expected)
    element("#slots button").click()
    await waitFor(()=>assert.equal(element("#result").textContent,text))
    assert.equal(element(".placement-note strong").textContent,"slot "+position)

    // The next draw may repeat the previous position, even after inspecting a decoy.
    element("#slots button").click()
    await waitFor(()=>assert.equal(element("#slots").dataset.stage,"stored"))
    assert.equal(document.querySelector("#slots [data-real]"),null)
    checkHidden(expected)
    element("#slots button").click()
    await waitFor(()=>assert.equal(element("#result").textContent,text))
    assert.equal(element(".placement-note strong").textContent,"slot "+position)
    submit()
    await waitFor(()=>assert.ok(!document.querySelector(".hive")))
  }
  assert.deepEqual(errors,[])
})
