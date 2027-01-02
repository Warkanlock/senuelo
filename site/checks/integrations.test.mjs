// Exercise the exact prerendered page and production bundle without network access.
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import test from "node:test"
import assert from "node:assert/strict"
import { Window } from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist")
const source = path => readFileSync(path, "utf8").trim()
const page = source(join(root, "guides.html"))
const win = new Window({url: "https://example.invalid/senuelo/guides.html#uses", settings: {
  disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true
}})
const {document} = win
document.write(page)
const element = selector => {
  const el = document.querySelector(selector)
  assert.ok(el, "Missing " + selector)
  return el
}
const findTab = (section, name) => {
  const item = [...element(section).querySelectorAll('[role="tab"]')].find(t => t.textContent === name)
  assert.ok(item, "Missing tab " + name)
  return item
}
const press = key => {
  for (const type of ["keydown", "keyup"]) {
    document.activeElement.dispatchEvent(new win.KeyboardEvent(type, {key, bubbles:true, cancelable:true}))
  }
}

test("Example addresses survive Cloudflare delivery without JavaScript", () => {
  const spec = source(join(root,"spec/index.html"))
  assert.match(page, /billing@example\.org/)
  assert.match(spec, /billing@example\.org/)
  assert.match(spec, /@example\.invalid/)
  for (const html of [page,source(join(root,"index.html")),source(join(root,"lab.html")),spec]) {
    const exposed = html.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, "")
    assert.doesNotMatch(exposed, /@example\.(?:org|invalid)\b/)
  }
})

test("The guide index links to every task before hydration", () => {
  const index = element("nav.guide-topics")
  for (const id of ["storage","start","javascript","configurable","permissions","separate-rows","store-keys",
                    "independent-stores","recovery","uses","when","alternatives","faq","maintenance","benchmarks"]) {
    assert.equal(index.querySelectorAll(`a[href="#${id}"]`).length,1,"Guide link for "+id)
    assert.ok(document.getElementById(id),"Missing guide "+id)
  }
})

test("Each exercise is part of its guide before hydration", () => {
  assert.equal(document.querySelector('a[href*="explorer.html"],a[href*="storage.html"]'),null)
  for (const [chapter,exercise] of [
    ["configurable","sample"],["storage","flow"],["storage","slots"],["storage","bytes"],
    ["separate-rows","value-rows"],["separate-rows","row-costs"],
    ["uses","use-cases"],["start","packed-examples"]
  ]) {
    assert.equal(document.querySelectorAll("#"+chapter+" #"+exercise).length,1,exercise)
  }
  assert.ok(element('#when a[href="#workflow-deploy"]'))
  assert.ok(element('#faq a[href="#value-rows"]'))
  assert.match(element("#start details:has(#packed-examples) > summary").textContent,/seven runnable examples/)
})

test("All use cases and both branch downloads are available before hydration", () => {
  assert.equal(element("#when").querySelectorAll("details summary").length,23)
  for (const link of document.querySelectorAll('#when a[href^="#"],#store-keys a[href^="#"]')) {
    assert.ok(document.getElementById(link.hash.slice(1)), "Missing guide section " + link.hash)
  }
  assert.equal(element('#when a[href="#store-keys"]').textContent.trim(),"Test a misrouted invoice")
  assert.equal(element('#when a[href="#locker-example"]').textContent.trim(),"Run the locker example")
  assert.match(element("#locker-example").textContent,/parcel locker/)
  assert.equal(element('#separate-rows a[href="./rows.mjs"][download]').textContent,"rows.mjs")
  assert.match(element("#separate-rows").textContent,/node rows\.mjs.*prints C01/)
  for (const name of ["branches.mjs","senuelo.mjs"]) {
    assert.equal(element(`#store-keys a[download][href="./${name}"]`).textContent,name)
  }
  assert.match(element("#store-keys").textContent,/Node\.js 22\.13 or later/)
  const program = source("branches.mjs")
  assert.equal(source(join(root,"branches.mjs")),program)
  assert.ok(program.includes(element("#store-keys pre code").textContent))
})

test("The static guides link to the public example and identify the source checkout", () => {
  assert.match(element("#javascript pre code").textContent, /lookupV2\(key, context, row.pickup_phone_ref\)/)
  assert.match(element("#javascript").textContent, /order 84/)
  assert.match(element("#javascript").textContent, /\+12025550142/)
  assert.match(element("#start").textContent, /source repository/)
  assert.match(element("#separate-rows pre code").textContent, /sealRowsV2\(key, field, "\+12025550142", decoys\)/)
  assert.equal(element("#independent-stores details pre code").textContent.trim(),
    source("../crates/senuelo-sqlite/examples/independent_stores.rs"))
  assert.match(element("#independent-stores samp").textContent, /rejected both cross-store key swaps/)
  assert.equal(element("#recovery details pre code").textContent.trim(),
    source("../crates/senuelo-recovery/examples/stores.rs"))
  assert.match(element("#recovery samp").textContent, /verified the original field/)
  assert.ok(element('#storage a[href="https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation"]'))
  assert.ok(element('#store-keys a[href="#recovery"]'))
  assert.ok(element('#recovery a[href="https://arxiv.org/abs/2409.07490"]'))
  assert.match(element("#configurable pre code").textContent, /const decoys = \["\+12025550173", "\+12025550126", "\+12025550191"\]/)
  for (const name of ["phone.mjs","configurable.mjs","lookup.mjs","rows.mjs"]) {
    const program = readFileSync(name,"utf8")
    assert.equal(readFileSync(join(root,name),"utf8"),program)
    assert.ok(source("src/sdk/README.md").includes("```js\n"+program+"```"), name)
  }
  assert.match(element("#start details pre code").textContent, /git clone --branch main/)
  assert.match(element("#examples").textContent,/node sample_order_rows\.mjs/)
  assert.match(element("#examples pre code").textContent,/encrypt\(key, field,/)
  assert.match(element("#examples pre code").textContent,/recover\(key, field,/)
  const home = new Window({settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}})
  home.document.write(source(join(root,"lab.html")))
  assert.equal(element("#examples pre code").textContent,home.document.querySelector("#start pre code").textContent)
  assert.equal(element("#quickstart pre").textContent,home.document.querySelector("#case-order pre").textContent)
  home.close()
  for (const area of ["#examples","#javascript"]) {
    const block = element(area+" pre.language-bash").textContent
    assert.ok(block.includes("node --input-type=module <<'JS'\n"+element(area+" pre code").textContent+"\nJS"))
  }
  assert.equal(document.querySelector('a[href*="verify-email"]'), null)
})

test("Guide tabs show the checked-in examples, explain each diagram and copy commands", async t => {
  for (const name of ["window","document","location","navigator","Node","HTMLElement","HTMLInputElement","MutationObserver",
                      "CustomEvent","Event","NodeFilter","getComputedStyle","requestAnimationFrame","cancelAnimationFrame"]) {
    Object.defineProperty(globalThis, name, {value: win[name], configurable: true})
  }
  const errors = []
  win.addEventListener("error", event => errors.push(event.message))
  t.after(() => win.close())
  await import(pathToFileURL(join(root, "guides.js")))
  const waitFor = check => t.waitFor(check, {interval:5, timeout:2000})
  const currentGuide = hash => waitFor(() => {
    const active = document.querySelectorAll('.guide-topics a[aria-current="page"]')
    assert.deepEqual([...active].map(link=>link.hash),[hash])
  })
  await currentGuide("#uses")
  await t.test("Guide search clears with Escape and opens a match without putting the query in the URL", async ()=>{
    const input = element('.guide-filter input')
    const set = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,"value").set
    async function filter(value,count) {
      input.focus()
      set.call(input,value)
      input.dispatchEvent(new win.Event("input",{bubbles:true}))
      await waitFor(()=>assert.equal(document.querySelectorAll(".guide-topics a").length,count,value))
    }
    await filter("no such guide",0)
    assert.match(element(".guide-empty").textContent,/No guides found/)
    press("Escape")
    await waitFor(()=>assert.equal(input.value,""))
    assert.ok(document.activeElement===input)
    await filter("senuelo",1)
    assert.equal(element(".guide-topics a").hash,"#start")
    element(".guide-filter button").click()
    await waitFor(()=>assert.equal(input.value,""))
    await filter("Python",1)
    press("Enter")
    await currentGuide("#start")
    await waitFor(()=>assert.equal(element('#examples [role="tab"][aria-selected="true"]').textContent,"Python"))
    assert.equal(win.location.hash,"#start-python")
    assert.ok(element("#start details.practice").open)
    await filter("wrong id",1)
    assert.equal(element(".guide-topics a").hash,"#use-cases")
    await filter("C",1)
    assert.equal(element(".guide-topics a").hash,"#start-c")
    await filter("install CLI",1)
    assert.equal(element(".guide-topics a").hash,"#start-shell")
    for (const [query,id] of [
      ["rotate key","rotate-key"], ["key rotation","rotate-key"],
      ["wrong key","wrong-key"], ["error","field-error"],
      ["field operation failed","field-error"], ["  MIGRATE   v1 ","migrate-v1"]
    ]) {
      await filter(query,1)
      await waitFor(()=>assert.equal(element(".guide-topics a").hash,"#"+id))
      press("Enter")
      await currentGuide("#maintenance")
      assert.equal(win.location.hash,"#"+id)
      assert.equal(win.location.search,"")
      assert.equal(input.value,"")
      assert.ok(document.activeElement===element("#"+id))
    }
    await filter("PostgreSQL permissions",1)
    press("Enter")
    await currentGuide("#permissions")
    assert.equal(element("#current-guide").textContent,"PostgreSQL permissions")
    assert.equal(input.value,"")
    assert.equal(win.location.search,"")
    win.location.hash = "#uses"
    await currentGuide("#uses")
  })
  await waitFor(() => assert.equal(element('#uses [aria-label="Choose an application"]').tabIndex, 0))
  const selected = item => waitFor(() => {
    assert.equal(item.getAttribute("aria-selected"), "true", item.textContent)
    const panel = document.getElementById(item.getAttribute("aria-controls"))
    assert.ok(panel, "Missing panel for " + item.textContent)
    assert.equal(panel.getAttribute("aria-labelledby"), item.id)
    assert.equal(panel.hidden, false)
  })
  const tab = async (section, name) => {
    const item = findTab(section, name)
    item.dispatchEvent(new win.MouseEvent("mousedown", {bubbles:true, button:0}))
    await selected(item)
  }

  function checkRust(section, pkg, name) {
    const panel = section+' [role="tabpanel"][data-state="active"]'
    assert.equal(element(panel+' .snippet code').textContent,
      'cargo run --locked --quiet -p '+pkg+' --example '+name)
    assert.equal(element(panel+' details .snippet code').textContent,
      readFileSync('../crates/'+pkg+'/examples/'+name+'.rs', 'utf8'))
  }
  checkRust('#uses', 'senuelo-sqlite', 'quickstart')
  const billing = findTab("#uses", "Billing email")
  const pickup = findTab("#uses", "Pickup phone")
  billing.focus()
  press("ArrowRight")
  await selected(pickup)
  checkRust("#uses", "senuelo-sqlite", "pickup")
  assert.ok(document.activeElement === pickup)
  assert.match(element(".case-text").textContent, /order 84/)
  press("ArrowLeft")
  await selected(billing)
  assert.ok(document.activeElement === billing)
  await tab("#uses", "Pickup phone")
  assert.match(element(".case-text").textContent, /order 84/)
  await tab("#uses", "Write")
  assert.equal(element(".flow img").getAttribute("src"), "./write.svg")
  element('.diagram [aria-label="Key + context"]').click()
  await waitFor(() => assert.match(element('.flow [role="status"]').textContent,/tenant\/7\/order\/84\/pickup-phone/))
  await tab("#uses", "Seat draw")
  checkRust("#uses", "senuelo", "seat")
  assert.match(element(".case-text").textContent, /64 labels/)
  const seatRef = element("#uses .field-pair div:last-child dd").textContent
  assert.ok(seatRef && source("../crates/senuelo/examples/seat.rs").includes(seatRef))
  await tab("#uses", "Read")
  assert.equal(element(".flow img").getAttribute("src"), "./open.svg")
  assert.equal(document.querySelector('.diagram [aria-label="Fetch record"]'), null)

  win.location.hash = "#start"
  await currentGuide("#start")
  await tab("#examples","CLI")
  const standalone = element("#examples pre code").textContent
  const version = source("../cmd/senuelo/Cargo.toml").match(/^version = "([^"]+)"/m)[1]
  assert.equal(standalone,`gh release download cli-v${version} -R Warkanlock/senuelo -p install-senuelo.sh &&\n  sh install-senuelo.sh &&\n  "$HOME/.local/bin/senuelo" demo`)
  assert.ok(source("../README.md").includes(standalone))
  assert.ok(source("../docs/wiki/Command-line.md").includes(standalone))
  assert.equal(element("#examples .snippet:has(+ samp) pre code").textContent,'PATH="$HOME/.local/bin:$PATH" sh sample_order.sh')
  assert.equal(element("#examples samp b").textContent, "+12025550142")
  assert.match(element("#examples samp + .snippet pre code").textContent,/for decoy in \+12025550173 \+12025550126 \+12025550191/)
  assert.match(element("#examples").textContent,/demo_8142/)
  assert.equal(element("#examples details pre code").textContent,'cargo install --locked --path cmd/senuelo\nexport PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"\nsh sample_order.sh')
  assert.equal(element("#examples details + details pre code").textContent, readFileSync("../cmd/senuelo/examples/seat.sh", "utf8"))
  for (const [name,operation,command] of [
    ["Rust","key.seal_v2(","--example sample_order_rust"],
    ["C","senuelo_v2_seal(","sample_order.c"],
    ["SQLite","db.transaction(","--example sample_order_sqlite"],
    ["In place","seal_in_place_v2(","--example sample_order_buffer"],
    ["Python","client.seal_v2(","sample_order.py"],
    ["PostgreSQL","IsolationLevel::RepeatableRead","--example sample_order_postgresql"]
  ]) {
    await tab("#examples",name)
    const code = element("#examples samp + .snippet pre code").textContent
    assert.ok(code.includes(operation) && code.includes("tenant/7/order/84/pickup-phone"))
    assert.match(element("#examples pre code").textContent,/git clone --branch main/)
    assert.ok(element("#examples .snippet:has(+ samp) pre code").textContent.includes(command))
    assert.ok(element("#examples samp b").textContent.includes(name==="In place" ? "1189" : "+12025550142"))
  }

  await tab("#examples", "CLI")
  const copy = element('#examples button[aria-label^="Copy code"]')
  const feedback = message => waitFor(() => assert.equal(copy.querySelector('[role="status"]').textContent, message))
  const commands = element("#examples pre").textContent
  copy.click()
  await feedback("Copied")
  assert.equal(await win.navigator.clipboard.readText(), commands)
  t.mock.method(win.navigator.clipboard, "writeText", async () => { throw Error("Clipboard unavailable") }, {times:1})
  copy.click()
  await feedback("Use the copy shortcut")
  assert.equal(win.getSelection().toString(), commands)

  await t.test("Shared workflow links keep the preview, the local command and the install sample together", async ()=>{
    for (const [row,expected] of [["supplier","ACCT-4827"],["integration","rot_8Kp2mQ"],["order","+12025550142"],
      ["member","MBR-2784"],["deploy","deploy_7mQ2kL"],["alert","alerts@example.org"]]) {
      win.location.hash = "#run-"+row
      await currentGuide("#storage")
      await waitFor(()=>assert.match(element("#quickstart pre").textContent,new RegExp("node workflow.mjs "+row+"$")))
      await waitFor(()=>assert.equal(document.title,element("#storage h2").textContent+" | Señuelo guides"))
      element("#quickstart .run-job").click()
      await waitFor(()=>assert.equal(element("#quickstart .check-results b").textContent,expected))
      await waitFor(()=>assert.equal(element("#examples samp b").textContent,expected))
    }
    win.location.hash = "#versions"
    await currentGuide("#start")
    assert.equal(element("#versions").open,true)
    assert.ok(element(".compatibility").textContent.includes(version))
    assert.ok(element(".compatibility").textContent.includes("v1.0.0"))
  })

  assert.deepEqual(errors, [])
})
