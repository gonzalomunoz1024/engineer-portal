import { Link } from 'react-router-dom'
import { Callout, Card, CardGrid, DocHeader, Flow, H2 } from '../ui'

export function Concepts() {
  return (
    <>
      <DocHeader
        eyebrow="Key concepts"
        title="Four ideas. That's the whole platform."
        lead="Almost every question new engineers ask comes from mixing these up. Read this once; everything else follows from it."
      />

      <H2 id="four-ideas">The four ideas</H2>
      <CardGrid cols={2}>
        <Card title="Resource type">
          <p>
            A kind of thing, like <code>virtual-machine</code>, <code>ibm-mq-queue</code> or <code>container-image</code>.
            It names the thing (a noun), its API collection path, its id parameter and its outputs. Every workflow
            belongs to exactly one resource type.
          </p>
        </Card>
        <Card title="Workflow">
          <p>
            One verb on that resource type: <code>create</code>, <code>delete</code>, <code>update</code>, or a
            custom one like <code>start</code>. The noun and verb pair is unique: only one workflow answers
            "create container image".
          </p>
        </Card>
        <Card title="Resource registry">
          <p>
            The platform's record of every resource that exists. A <strong>create</strong> workflow adds to it with
            a <strong>Register</strong> step. Any other workflow picks a resource from it and changes it with
            a <strong>Use</strong> step.
          </p>
        </Card>
        <Card title="Credential">
          <p>
            A reference to a secret, never the secret. A step says <code>credential: token:my-token</code>; the
            platform reads the client id and secret from Vault when the step runs.
          </p>
        </Card>
      </CardGrid>

      <H2 id="lifecycle">How they fit together</H2>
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

      <Callout kind="tip" title="The rule to remember">
        <p>
          <strong>A create workflow makes something new, then registers it</strong>, so the Studio keeps a record of
          it. <strong>Every other workflow works on something that already exists</strong>: whoever runs it picks
          one of those records, and the workflow finishes with a <strong>Use</strong> step that writes down what changed.
        </p>
        <p>
          In the YAML, the picked record is an input marked <code>x-resource</code>, and steps read it
          as <code>$resources.&lt;input&gt;</code>.
        </p>
      </Callout>

      <p>Ready? <Link to="/tutorial/resource-type">Go to step 1: create the resource type</Link>.</p>
    </>
  )
}
