import { ArrowRightIcon, ArrowUpIcon, CaretDownIcon } from "@phosphor-icons/react/ssr"
import { repo } from "./commands"
import { Navigation } from "./navigation"
import { EmailDemo, LookupDiagram, useEmailDemo } from "./email-demo"
import { decoyCount, emailField } from "./email-sample"
import { Quickstart } from "./install"

function Limits() {
  return <section id="limits" aria-labelledby="limits-title">
    <div>
      <h2 id="limits-title">Before you use Señuelo</h2>
      <p>Señuelo is in alpha. Use sample data while you evaluate it. Keep the app key outside the database.</p>
      <a className="text-link" href="./guides.html#security">Read the security guide <ArrowRightIcon size={17} aria-hidden="true"/></a>
    </div>
    <div className="questions">
      <details>
        <summary>What can someone see in a database copy?<CaretDownIcon size={18} aria-hidden="true"/></summary>
        <p>They can see the reference, the number of rows and their sizes. No column marks which row holds the original. Someone watching live queries could see which rows the app reads together.</p>
        <a href="./spec/#threat-model">What the protocol assumes</a>
      </details>
      <details>
        <summary>What do the decoys add?<CaretDownIcon size={18} aria-hidden="true"/></summary>
        <p>Each decoy gives the app another encrypted value to store and check. The key lets the app verify each label and discard the decoys. There’s no proven security gain over encrypting one fixed-size value.</p>
        <a href="./guides.html#alternatives">Compare storage options</a>
      </details>
      <details>
        <summary>Can I change the number of decoys?<CaretDownIcon size={18} aria-hidden="true"/></summary>
        <p>Yes. The current v2 format supports 1 to 255 decoys per value. Use the same count when you read it back.</p>
        <a id="key-lookup" href="./lab.html#demo">Try a different count in the field explorer</a>
      </details>
      <details>
        <summary>Where would I use this in an app?<CaretDownIcon size={18} aria-hidden="true"/></summary>
        <p>For an email alert, the job queue can hold an alert ID. The service that sends the email reads the address just before delivery. Other services can retry the job without handling the address.</p>
        <a id="when" href="./lab.html#when">Explore six sample jobs</a>
      </details>
    </div>
  </section>
}

function Footer() {
  return <footer>
    <a className="brand" href="#top"><img alt="" src="./senuelo.svg" width="28" height="28"/>Señuelo</a>
    <nav aria-label="Resources" id="access">
      <a href="./lab.html">Field explorer</a>
      <a href="./guides.html">Guides</a>
      <a href="./spec/">Specification</a>
      <a href={repo+"/wiki"}>Wiki</a>
      <a href={repo}>GitHub</a>
    </nav>
    <div className="credits">
      <a href={repo+"/blob/main/SECURITY.md#report-a-concern"}>Report a security concern</a>
      <a href={repo+"/blob/main/LICENSE"}>MIT license</a>
      <a href="./licenses.txt">Third-party licenses</a>
      <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">Hosting privacy</a>
      <a href="https://docs.github.com/en/site-policy/github-terms/github-terms-of-service">Hosting terms</a>
      <a href="#top">Back to top <ArrowUpIcon size={16} aria-hidden="true"/></a>
    </div>
  </footer>
}

export function Home() {
  const demo = useEmailDemo()
  return <div className="landing">
    <a href="#main" className="skip">Skip to content</a>
    <Navigation/>
    <main id="main" tabIndex={-1}>
      <div className="hero" id="storage">
        <div className="introduction">
          <h1>Encrypt database fields with decoys.</h1>
          <p>Señuelo encrypts one email address and three made-up addresses called decoys. All four rows look alike. Your app uses its key to read back the original.</p>
          <a className="action" href="#start">Get started <ArrowRightIcon size={19} aria-hidden="true"/></a>
        </div>
        <EmailDemo demo={demo}/>
      </div>
      <Quickstart field={emailField} count={decoyCount}/>
      <LookupDiagram demo={demo}/>
      <Limits/>
    </main>
    <Footer/>
  </div>
}
