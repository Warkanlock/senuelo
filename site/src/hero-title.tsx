// A translation, the four lowercase ASCII bytes, and two NASM byte declarations.
const forms = [
  {text:"数据", lang:"zh-Hans"},
  {text:"100  97\n116  97"},
  {text:"0x6461\n0x7461"},
  {text:"db 'da'\ndb 'ta'"}
]

export function HeroTitle() {
  return <h1 aria-label="Give attackers decoys, not data.">
    <span>Give attackers <br/>decoys, not </span><span className="hero-word">
      <span>data</span>
      <span aria-hidden="true" className="word-forms">
        {forms.map(form=><span key={form.text} lang={form.lang} data-text={form.text}/>)}
      </span>
    </span>.
  </h1>
}
