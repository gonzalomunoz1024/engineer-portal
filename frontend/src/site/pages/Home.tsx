import { Icon } from '../shell/icons'
import { Button, Card, CardGrid, LinkCard } from '../ui'

/** The home page: what LightSpeed is, in the words of the product brief, and where to go next. */
export function Home() {
  return (
    <div className="ls-home">
      <section className="ls-hero" aria-labelledby="hero-title">
        <div className="ls-inner">
          <div>
            <p className="ls-eyebrow">LightSpeed</p>
            <h1 id="hero-title" tabIndex={-1}>Infrastructure automation, made reusable and composable</h1>
            <p className="ls-lead">
              LightSpeed turns infrastructure capabilities into reusable, governed building blocks that teams
              combine visually into automated infrastructure outcomes.
            </p>
            <div className="ls-actions">
              <Button to="/tutorial">Start the tutorial</Button>
              <Button to="/api-docs" variant="secondary">Read the API documentation</Button>
            </div>
          </div>
          <HowItWorksSmall />
        </div>
      </section>

      <section aria-labelledby="what-title">
        <div className="ls-inner">
          <h2 id="what-title">What LightSpeed is</h2>
          <p className="ls-section-lead">
            Infrastructure service providers publish their capabilities once. Application and platform teams combine
            those capabilities into reusable workflows, and the set of automation everyone can use keeps growing.
          </p>
          <p>
            Infrastructure automation already exists across the enterprise. Using it can mean learning each
            service's tooling, processes, interfaces and automation patterns. LightSpeed gives that expertise one
            common model: capabilities that can be discovered, combined and consumed through one consistent experience.
          </p>
          <p className="ls-shift">
            <strong>The shift:</strong> from consuming individual infrastructure services to composing infrastructure outcomes.
          </p>
        </div>
      </section>

      <section className="ls-band-wash" aria-labelledby="how-title">
        <div className="ls-inner">
          <h2 id="how-title">How it works</h2>
          <p className="ls-section-lead">
            One experience connects the teams that provide infrastructure with the teams that use it. LightSpeed is
            the governance and execution layer between them.
          </p>
          <div className="ls-how">
            <div className="ls-how-col">
              <span className="ls-how-tool">Console</span>
              <h3>Service providers</h3>
              <p>Turn their automation into standardized, reusable capabilities.</p>
              <ul aria-label="Example capabilities">
                <li>MongoDB</li><li>Kafka</li><li>S3</li><li>OCP</li><li>SQL</li><li>Ansible</li>
              </ul>
            </div>
            <div className="ls-how-arrow"><Icon name="arrow" size={26} /><span>Onboard and publish capabilities</span></div>
            <div className="ls-how-col is-core">
              <h3>LightSpeed</h3>
              <p>A reusable infrastructure ecosystem: standardized, governed, secure and observable.</p>
              <ul aria-label="What LightSpeed provides">
                <li>Policy and guardrails</li><li>Approvals</li><li>Orchestration</li><li>Authentication and access</li><li>Monitoring</li><li>Audit and compliance</li>
              </ul>
            </div>
            <div className="ls-how-arrow"><Icon name="arrow" size={26} /><span>Discover and compose capabilities</span></div>
            <div className="ls-how-col">
              <span className="ls-how-tool">Studio</span>
              <h3>Consumers</h3>
              <p>Find those capabilities and combine them into workflows that deliver an outcome.</p>
              <ul aria-label="What consumers do in Studio">
                <li>Build workflows visually</li><li>Combine services</li><li>Add guardrails and approvals</li><li>Reuse workflows</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="ways-title">
        <div className="ls-inner">
          <h2 id="ways-title">Two ways to create value</h2>
          <p className="ls-section-lead">
            Providers expand what is available. Consumers turn what is available into outcomes. Each side makes the
            other more useful.
          </p>
          <CardGrid cols={2}>
            <Card title="Provide a capability" icon="blocks">
              <p>
                <strong>For infrastructure service providers, in Console.</strong> Productize your infrastructure
                expertise once and publish it for the whole enterprise to reuse: onboard, define, publish, manage.
              </p>
              <p>Examples: create a database, create a Kafka topic, create a file store, provision a namespace.</p>
            </Card>
            <Card title="Compose an outcome" icon="compose">
              <p>
                <strong>For application and platform teams, in Studio.</strong> Combine capabilities from several
                providers into one workflow, then run it and reuse it: discover, compose, execute, reuse.
              </p>
              <p>Example: MongoDB, a Kafka topic and an S3 file store become one "provision application environment" workflow.</p>
            </Card>
          </CardGrid>
        </div>
      </section>

      <section className="ls-band-wash" aria-labelledby="outcome-title">
        <div className="ls-inner">
          <h2 id="outcome-title">From individual capabilities to outcomes</h2>
          <p className="ls-section-lead">
            Consumers work with outcomes, not with each infrastructure implementation. This is the path a request takes.
          </p>
          <ol className="ls-outcome">
            <li><h3>Available capabilities</h3><p>Providers publish reusable capabilities, such as MongoDB, Kafka and S3 operations.</p></li>
            <li><h3>Compose in Studio</h3><p>A consumer combines capabilities visually into one repeatable workflow.</p></li>
            <li><h3>Execute with guardrails</h3><p>LightSpeed runs the workflow with governance, approvals and observability built in. Temporal keeps it running through retries, failures and interruptions.</p></li>
            <li><h3>Infrastructure outcome</h3><p>A complete, standardized environment is delivered to the consumer.</p></li>
          </ol>
        </div>
      </section>

      <section aria-labelledby="why-title">
        <div className="ls-inner">
          <h2 id="why-title">Why teams use it</h2>
          <CardGrid cols={3}>
            <Card title="Faster consumption" icon="bolt"><p>A simpler path from an infrastructure need to an automated infrastructure outcome.</p></Card>
            <Card title="More reuse" icon="layers"><p>Provider automation becomes a reusable capability instead of an integration rebuilt for every consumer.</p></Card>
            <Card title="Governance built in" icon="shield"><p>Organizational requirements and guardrails are part of the provisioning experience.</p></Card>
            <Card title="Composition" icon="link"><p>Capabilities from several providers combine into higher-order workflows and outcomes.</p></Card>
            <Card title="Durable execution" icon="refresh"><p>Workflows continue reliably through failures and interruptions, using Temporal.</p></Card>
            <Card title="Expertise that scales" icon="chart"><p>Provider expertise is captured once and reused by a growing number of consumers.</p></Card>
          </CardGrid>
        </div>
      </section>

      <section className="ls-band-wash" aria-labelledby="start-title">
        <div className="ls-inner">
          <h2 id="start-title">Where to start</h2>
          <p className="ls-section-lead">Pick the one that matches what you came to do.</p>
          <CardGrid cols={3}>
            <LinkCard to="/tutorial" eyebrow="New to LightSpeed" title="Follow the tutorial" icon="book">
              Go from an API to a self-service workflow in four steps, with a picture of every screen.
            </LinkCard>
            <LinkCard to="/tutorial/concepts" eyebrow="Five minutes" title="Learn the four ideas" icon="blocks">
              Resource type, workflow, resource registry and credential. Everything else follows from these.
            </LinkCard>
            <LinkCard to="/api-docs" eyebrow="Building an integration" title="Use the API" icon="code">
              How routes are generated for every resource type, how to authenticate, and each endpoint with examples.
            </LinkCard>
          </CardGrid>
        </div>
      </section>

      <section className="ls-band-red" aria-labelledby="cta-title">
        <div className="ls-inner">
          <div>
            <h2 id="cta-title">Providers publish once. Consumers compose and reuse.</h2>
            <p>Build your first workflow in LightSpeed Studio.</p>
          </div>
          <Button to="/tutorial" variant="onred">Start the tutorial</Button>
        </div>
      </section>
    </div>
  )
}

/** The hero's picture: the same three boxes as "How it works", small enough to read at a glance. */
function HowItWorksSmall() {
  return (
    <div className="ls-how" style={{ gridTemplateColumns: '1fr', gap: 6 }} aria-hidden="true">
      <div className="ls-how-col"><span className="ls-how-tool">Console</span><h3>Providers publish capabilities</h3></div>
      <div className="ls-how-arrow" style={{ flexDirection: 'row', width: 'auto' }}><span style={{ transform: 'rotate(90deg)', display: 'grid' }}><Icon name="arrow" size={22} /></span></div>
      <div className="ls-how-col is-core"><h3>LightSpeed governs and runs them</h3></div>
      <div className="ls-how-arrow" style={{ flexDirection: 'row', width: 'auto' }}><span style={{ transform: 'rotate(90deg)', display: 'grid' }}><Icon name="arrow" size={22} /></span></div>
      <div className="ls-how-col"><span className="ls-how-tool">Studio</span><h3>Consumers compose outcomes</h3></div>
    </div>
  )
}
