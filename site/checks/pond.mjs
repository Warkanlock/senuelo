// Read the example through the same controls a visitor uses.
export async function inspectDecoys(scope) {
  const pond = scope.locator('.sample-pond[data-stage="field"]')
  const values = []
  for (const duck of await pond.getByRole("button",{name:/^Input \d+, Decoy /}).all()) {
    await duck.click()
    values.push(await pond.locator("figcaption code").textContent())
  }
  return values
}
