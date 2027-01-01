import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {readFileSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {pathToFileURL} from "node:url"
import {Window} from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist")

test("From a new tab to a local run and a fresh sample", async t=>{
  const win = new Window({url:"https://example.invalid/senuelo/",settings:{
    disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true
  }})
  t.after(()=>win.close())
  const {document,sessionStorage} = win
  const find = selector=>document.querySelector(selector)
  const wait = check=>t.waitFor(check,{interval:5,timeout:2000})
  document.write(readFileSync(join(root,"index.html"),"utf8"))
  for (const name of ["window","document","location","navigator","Node","Element","HTMLElement","HTMLInputElement",
    "MutationObserver","CustomEvent","Event","NodeFilter","getComputedStyle","requestAnimationFrame",
    "cancelAnimationFrame","ResizeObserver","matchMedia"]) {
    Object.defineProperty(globalThis,name,{value:win[name],configurable:true})
  }
  const errors = []
  win.addEventListener("error",event=>errors.push(event.message))
  await import(pathToFileURL(join(root,"home.js")))
  const input = find("#demo-value")
  await wait(()=>assert.equal(input.disabled,false))
  const edit = text=>{
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,"value").set.call(input,text)
    input.dispatchEvent(new win.Event("input",{bubbles:true}))
  }
  const reference = ()=>find(".film-source dd code")?.textContent
  const initial = reference()
  assert.equal(input.value,"+12025550142")
  assert.ok(initial)
  assert.ok(!find(".recovered"))
  assert.equal(sessionStorage.length,0)
  edit("雪".repeat(85))
  await wait(()=>assert.equal(input.getAttribute("aria-invalid"),"true"))
  assert.ok(find("#use-key").disabled)
  assert.equal(reference(),undefined)
  find("#demo-status button").click()
  await wait(()=>assert.equal(input.value,"+12025550142"))
  assert.ok(document.activeElement===input)
  const preset = reference()
  const draft = "Fictional-東京"
  edit(draft)
  await wait(()=>assert.notEqual(reference(),preset))
  find('[aria-label="Add decoy"]').click()
  await wait(()=>assert.equal(find(".encrypted ol").children.length,10))
  const saved = reference()
  assert.ok(sessionStorage.length>0)
  assert.ok(!find(".film-source").textContent.includes(draft))
  assert.ok(!find(".copy-view").textContent.includes(draft))
  find("#use-key").click()
  await wait(()=>assert.equal(find(".recovered")?.textContent,draft))
  assert.equal(reference(),saved)
  assert.equal(document.querySelectorAll(".film-open li").length,5)
  assert.equal(find(".film-return span").textContent,"Verified 5 rows · Skipped 4 decoys")
  find("#use-key").click()
  await wait(()=>assert.ok(!find(".recovered")))
  assert.equal(find(".film-steps [aria-current]").textContent,"Reference")
  find("#use-key").click()
  await wait(()=>assert.equal(find(".recovered")?.textContent,draft))

  // A page restored from the back/forward cache must relock the saved rows.
  const resume = ()=>{
    const event = new win.Event("pageshow")
    Object.defineProperty(event,"persisted",{value:true})
    win.dispatchEvent(event)
  }
  resume()
  await wait(()=>assert.ok(!find(".recovered")))
  assert.equal(reference(),saved)
  assert.equal(input.value,draft)

  const copy = async ()=>{
    find('#start .snippet button[aria-label^="Copy"]').click()
    await wait(()=>assert.equal(find("#start .snippet [role=status]").textContent,"Copied"))
    const copied = await win.navigator.clipboard.readText()
    assert.equal(copied,find("#start pre").textContent)
    return copied
  }
  const switchView = async ()=>{
    const before = !!find("#start pre.language-bash")
    find("#start .snippet-toggle").click()
    await wait(()=>assert.notEqual(!!find("#start pre.language-bash"),before))
  }
  const picker = find(".case-picker select")
  for (const [row,expected] of [
    ["order","+12025550142"],["supplier","ACCT-4827"],["integration","rot_8Kp2mQ"],
    ["deploy","deploy_7mQ2kL"],["member","MBR-2784"],["alert","alerts@example.org"]
  ]) {
    const before = reference()
    const choice = find("#when select")
    choice.value = row
    choice.dispatchEvent(new win.Event("change",{bubbles:true}))
    await wait(()=>assert.ok(find("#case-"+row)))
    assert.equal(reference(),before)
    const panel = find("#case-"+row)
    assert.equal(panel.querySelector("a").getAttribute("href"),"./guides.html#run-"+row)
    assert.ok(!panel.textContent.includes(expected))
    panel.querySelector(".run-job").click()
    await wait(()=>assert.equal(panel.querySelector(".check-results b")?.textContent,expected))
    assert.deepEqual([...panel.querySelectorAll(".check-results b")].map(b=>b.textContent),
      [expected,"No value returned","No value returned"])
    assert.ok(!panel.querySelector(".workflow").textContent.includes(draft))
    const snippet = panel.querySelector(".local-run pre").textContent
    assert.equal(snippet.split("\n").at(-1).trim(),"node workflow.mjs "+row)
    const trace = execFileSync(process.execPath,["workflow.mjs",row],{cwd:root,encoding:"utf8"}).trim().split("\n")
    assert.equal(trace.length,5)
    assert.equal(panel.querySelector(".local-run samp").textContent,trace.join("\n"))
    if (row==="order") {
      assert.deepEqual(JSON.parse(trace[0].slice(8)),{order_id:84,amount_usd:120})
      assert.ok(readFileSync("../README.md","utf8").includes(trace.join("\n")))
    }
    assert.deepEqual(JSON.parse(trace[1].slice(8)),JSON.parse(panel.querySelector(".receipt code").textContent))
    assert.ok(!trace[0].includes(expected) && !trace[1].includes(expected))
    assert.ok(trace[2].endsWith(expected))
    for (const line of trace.slice(3)) assert.ok(line.endsWith("No value returned"))
    panel.querySelector('button[aria-controls="demo"]').click()
    await wait(()=>assert.equal(picker.value,row))
    assert.equal(location.hash,"#demo")
    if (row==="order") {
      assert.equal(input.value,draft)
      assert.equal(reference(),before)
    } else {
      assert.equal(input.value,expected)
      assert.ok(!find(".recovered"))
    }
    const block = await copy()
    const [download,...run] = block.split("\n")
    assert.equal(download,"curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs &&")
    assert.ok(!block.includes(draft) && !block.includes(saved))
    // Use the staged module instead of going online. Execute the remaining shell block.
    const output = execFileSync("sh",["-s"],{cwd:root,input:run.join("\n")+"\n",encoding:"utf8"})
    assert.equal(output,expected+"\n")
    await switchView()
    const js = await copy()
    assert.equal(run.join("\n"),"node --input-type=module <<'JS'\n"+js+"\nJS")
    await switchView()
  }

  const rust = [...document.querySelectorAll("#start [role=tab]")].find(tab=>tab.textContent==="Rust")
  rust.dispatchEvent(new win.MouseEvent("mousedown",{button:0,bubbles:true}))
  await wait(()=>assert.equal(rust.getAttribute("aria-selected"),"true"))
  find("#demo .reset-sample").click()
  await wait(()=>assert.equal(input.value,"+12025550142"))
  assert.equal(find("#decoy-count").value,"3")
  assert.notEqual(reference(),saved)
  assert.ok(!find(".recovered"))
  assert.equal(rust.getAttribute("aria-selected"),"true")
  assert.equal(sessionStorage.length,1)
  assert.equal(sessionStorage.getItem("senuelo.examples.interface"),"rust")
  assert.ok(document.activeElement===input)
  sessionStorage.setItem("senuelo.guides.sample.1","invalid")
  resume()
  await wait(()=>assert.match(find("#demo-status").textContent,/saved sample was invalid/))
  assert.equal(sessionStorage.length,1)
  assert.ok(!find("#demo-status a"))
  find("#use-key").click()
  await wait(()=>assert.equal(find(".recovered")?.textContent,"+12025550142"))
  assert.deepEqual(errors,[])
})
