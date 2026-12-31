import assert from "node:assert/strict"
import test from "node:test"
import {resolve} from "node:path"
import {buildSync} from "esbuild"

const {outputFiles} = buildSync({
  stdin:{contents:'export * from "./src/guide-session"; export * from "./src/demo"',resolveDir:resolve(".")},
  target:"es2022",format:"esm",bundle:true,write:false
})
const {add,customerPhone,fields,sampleDecoys,demoDecoys,resizeSample,loadSession,saveSession,clearSession,storeSample} =
  await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"))

const draft = {field:3,count:2,draft:"fictional+雪@example.invalid",saved:null,result:null}
function tab(t) {
  const data = new Map()
  globalThis.window = {sessionStorage:{
    getItem:key=>data.get(key) ?? null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }}
  t.after(()=>{delete globalThis.window})
  return data
}

test("Demo variations fit the field and survive an encrypted draft and a count change",t=>{
  const data = tab(t)
  for (const text of ["Testing","A","雪🍏","🍏".repeat(63)+"A","x".repeat(253)]) {
    const variations = demoDecoys(fields[3],text,255)
    assert.equal(new Set(variations).size,255)
    for (const word of variations) {
      assert.notEqual(word,text)
      assert.ok(Buffer.byteLength(word)<=253)
      assert.equal(word,Buffer.from(word).toString())
    }
    const state = {...draft,draft:text,count:255,variations}
    assert.ok(saveSession(state))
    assert.deepEqual(loadSession(),state)
    const [raw] = data.values()
    assert.ok(!raw.includes(JSON.stringify(variations[0])))
  }
  const variations = demoDecoys(customerPhone,"Testing",3)
  const saved = add(customerPhone,"Testing",variations)
  const expanded = resizeSample(saved,10)
  assert.deepEqual(expanded.decoys.slice(0,3),variations)
  for (const word of expanded.decoys) assert.match(word,/^(Tes-[A-F0-9]{5}|[A-F0-9]{5}-ing)$/)
  saved.clear()
  expanded.clear()
})

test("The guide keeps neither plaintext nor placement in its tab entry",t=>{
  const data = tab(t)
  assert.ok(saveSession(draft))
  assert.deepEqual(loadSession(),draft)
  const [key] = data.keys()
  assert.ok(!data.get(key).includes(draft.draft))
  const field = fields[draft.field]
  const decoys = sampleDecoys(field,draft.count)
  // Equal inputs still have different roles. Never infer placement from the text.
  const saved = add(field,decoys[0],decoys)
  t.after(()=>saved.clear())
  for (const result of [null,saved.read(field.id+1),saved.read()]) {
    assert.ok(saveSession({...draft,draft:"",saved,result}))
    assert.ok(!data.get(key).includes(decoys[0]))
    assert.doesNotMatch(data.get(key),/"(?:position|candidates|value|opened)":/)
    const copy = loadSession()
    assert.deepEqual(copy.saved.sample,saved.sample)
    assert.deepEqual(copy.saved.example.rows,saved.example.rows)
    assert.deepEqual(copy.result,result)
    assert.deepEqual(copy.saved.read(),saved.read())
    copy.saved.clear()
  }
  data.set("another-app","keep")
  assert.ok(clearSession())
  assert.deepEqual([...data],[["another-app","keep"]])
})

test("Imported customer rows retain their exact labels even when generated values repeat",t=>{
  const data = tab(t)
  const decoys = ["+12025550111","+12025550111","+12025550177"]
  const saved = add(customerPhone,decoys[0],decoys)
  t.after(()=>saved.clear())
  storeSample(saved)
  const [[key,raw]] = data
  const copy = loadSession()
  t.after(()=>copy.saved.clear())
  assert.equal(copy.saved.field,customerPhone)
  assert.deepEqual(copy.saved.decoys,decoys)
  assert.deepEqual(copy.saved.read(),saved.read())
  assert.equal(copy.saved.read().context,"shop/15/phone")
  assert.equal(copy.saved.read(16).opened,null)
  assert.deepEqual(copy.saved.snapshot(),saved.snapshot())
  for (const text of decoys) assert.ok(!raw.includes(text))
  for (const change of [{stage:"draft"},{field:"order"},{count:2}]) {
    data.set(key,JSON.stringify({...JSON.parse(raw),...change}))
    assert.throws(loadSession)
  }
  clearSession()
  assert.equal(loadSession(),null)
})

test("A damaged primary or comparison record cannot become a restored guide sample",t=>{
  const data = tab(t)
  const field = fields[0]
  const saved = add(field,field.value,sampleDecoys(field,255))
  t.after(()=>saved.clear())
  assert.ok(saveSession({...draft,field:0,count:255,draft:"",saved}))
  const [[name,raw]] = data
  const copy = loadSession()
  assert.equal(copy.saved.example.rows.length,512)
  copy.saved.clear()
  for (const property of ["first","second"]) {
    const payload = JSON.parse(raw)
    const record = payload[property][1]
    payload[property][1] = record.slice(0,-1)+(record.endsWith("0")?"1":"0")
    data.set(name,JSON.stringify(payload))
    assert.throws(loadSession)
  }
  for (const count of [0,1.5,3,256]) {
    data.set(name,JSON.stringify({...JSON.parse(raw),count}))
    assert.throws(loadSession)
  }
})

test("A changed count retains the value, field and surviving decoys across a fresh write",t=>{
  tab(t)
  for (const field of [customerPhone,...fields]) {
    const original = add(field,"fictional Ａ",["fictional Ａ","B","C"])
    const larger = resizeSample(original,7)
    assert.equal(larger.decoys.length,7)
    assert.deepEqual(larger.decoys.slice(0,3),original.decoys)
    assert.notEqual(larger.sample.code,original.sample.code)
    const smaller = resizeSample(larger,1)
    assert.deepEqual(smaller.decoys,["fictional Ａ"])
    for (const saved of [larger,smaller]) {
      storeSample(saved)
      const restored = loadSession().saved
      assert.equal(restored.field,field)
      assert.equal(restored.read().opened.value,"fictional Ａ")
      assert.deepEqual(restored.decoys,saved.decoys)
      assert.deepEqual(restored.snapshot(),saved.snapshot())
      restored.clear()
      saved.clear()
    }
    original.clear()
  }
})

test("A failed write removes the stale sample and leaves other tab entries intact",t=>{
  const data = tab(t)
  data.set("other","keep")
  assert.ok(saveSession(draft))
  window.sessionStorage.setItem = ()=>{ throw Error("quota exceeded") }
  assert.equal(saveSession({...draft,draft:"changed"}),false)
  assert.equal(loadSession(),null)
  assert.deepEqual([...data],[["other","keep"]])
  Object.defineProperty(window,"sessionStorage",{get(){throw Error("denied")}})
  assert.equal(saveSession(draft),false)
  assert.equal(clearSession(),false)
})
