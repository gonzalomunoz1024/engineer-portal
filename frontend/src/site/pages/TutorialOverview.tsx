import { Link } from 'react-router-dom'
import { Button, CardGrid, DocHeader, Flow, H2, LinkCard } from '../ui'

export function TutorialOverview() {
  return (
    <>
      <DocHeader
        eyebrow="LightSpeed Studio tutorial"
        title="From an API to a self-service workflow"
        lead="Define a resource type, connect credentials, build a workflow that registers what it creates, and build a second workflow that acts on it. Each step is its own page, with a picture of every screen."
      />

      <H2 id="what-you-build">What you will build</H2>
      <p>
        The tutorial uses one example from start to finish: a <strong>container image</strong> in an image service.
        By the end you will have a <code>container-image</code> resource type, a workflow that creates an image and
        records it, and a workflow that updates an image that already exists. Use your own API in place of the
        example; the steps are the same.
      </p>
      <p>You don't need to know LightSpeed before you start. If a word is new, <Link to="/tutorial/concepts">Key concepts</Link> explains it in five minutes.</p>

      <H2 id="steps">The four steps</H2>
      <CardGrid cols={2}>
        <LinkCard to="/tutorial/resource-type" eyebrow="Step 1" title="Resource type">
          Describe the thing you manage: its name, its API path and its outputs.
        </LinkCard>
        <LinkCard to="/tutorial/credentials" eyebrow="Step 2 · Optional" title="Credentials">
          Only if the API you call needs sign-in. You name a Vault path; the platform reads it when the step runs.
        </LinkCard>
        <LinkCard to="/tutorial/create-workflow" eyebrow="Step 3" title="Create workflow">
          Define your form inputs, call your API, and end with Register so the platform tracks what you made.
        </LinkCard>
        <LinkCard to="/tutorial/use-the-resource" eyebrow="Step 4" title="Use the resource">
          Pick an existing resource, act on it, and end with Use to record the change.
        </LinkCard>
      </CardGrid>

      <H2 id="lifecycle">The lifecycle, in one picture</H2>
      <Flow
        label="The lifecycle of a resource"
        items={[
          { title: 'Resource type', sub: 'container-image' },
          { title: 'Create workflow', sub: 'verb: create' },
          { title: 'Register', sub: 'adds to registry', tone: 'ok' },
          { title: 'Update workflow', sub: 'input picks an image' },
          { title: 'Use', sub: 'changes the record', tone: 'info' },
        ]}
      />

      <H2 id="after">After the four steps</H2>
      <ul>
        <li><Link to="/tutorial/run">Run</Link>: run a workflow and follow what it does.</li>
        <li><Link to="/tutorial/sandbox-and-promote">Sandbox and promote</Link>: try a workflow safely, then make it available to others.</li>
        <li><Link to="/tutorial/reference">Reference</Link>: every field, route and expression on one page.</li>
        <li><Link to="/tutorial/faq">FAQ</Link>: the questions new engineers ask most.</li>
      </ul>

      <div className="ls-actions">
        <Button to="/tutorial/resource-type">Start with step 1</Button>
        <Button to="/tutorial/concepts" variant="secondary">Read the key concepts first</Button>
      </div>
    </>
  )
}
