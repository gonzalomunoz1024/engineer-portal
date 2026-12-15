import { Link } from 'react-router-dom'
import { Callout, DocHeader, Flow, H2, NeedsReview, Shot, Step, Steps } from '../ui'

export function StepUseResource() {
  return (
    <>
      <DocHeader
        eyebrow="Step 4 of 4"
        title="Use the resource"
        lead="Build a second workflow that picks an existing resource, acts on it, and ends with Use to record the change."
      />
      <NeedsReview>
        <p>
          The outline of this step comes from the existing tutorial. The click-by-click wording below was written
          without the original page, so button and field names need to be checked against LightSpeed Studio.
        </p>
      </NeedsReview>

      <H2 id="what-is-different">What is different from step 3</H2>
      <Flow
        label="The parts of a workflow that uses a resource"
        items={[
          { title: 'Resource input', sub: 'picks an image' },
          { title: 'HTTP step', sub: 'acts on it' },
          { title: 'Use', sub: 'changes the record', tone: 'info' },
        ]}
      />
      <p>
        The create workflow made something new. Every other workflow works on something that already exists.
        Whoever runs it picks one record from the registry, and the workflow finishes by writing down what changed.
      </p>

      <Steps>
        <Step n={1} id="new-workflow" title="Start a workflow with another verb"
          shot={<Shot file="use-new-workflow" alt="The New workflow form with the container-image resource type and the update verb chosen" caption="Same resource type, a different verb." />}>
          <p>
            Start a new workflow on <code>container-image</code> and choose the verb <code>update</code>, or type a
            custom verb such as <code>scan</code>.
          </p>
          <p>
            The verb decides the endpoint. <code>update</code> is <code>PATCH /api/v1/artifactory/container-images/{'{imageId}'}</code>;
            a custom verb is <code>POST .../{'{imageId}'}/actions/&lt;verb&gt;</code>.
          </p>
        </Step>

        <Step n={2} id="resource-input" title="Add an input that picks a resource"
          shot={<Shot file="use-resource-input" alt="A workflow input named image that lets the person choose one registered container image" caption="A resource input: the person chooses one image from the registry." />}>
          <p>
            Add an input, for example <code>image</code>, and make it a resource input for <code>container-image</code>.
            In the YAML this is an input marked <code>x-resource</code>.
          </p>
          <p>When someone runs the workflow, this input lists the images that were registered by the create workflow.</p>
        </Step>

        <Step n={3} id="act-on-it" title="Act on the picked resource"
          shot={<Shot file="use-http-step" alt="An HTTP step that reads the picked image's attributes with $resources.image" caption="Steps read the picked record through $resources." />}>
          <p>
            Add the step that does the work, usually an HTTP step that calls your API. Read the picked record
            with <code>$resources.image</code>, and its outputs
            with <code>$resources.image.attributes.&lt;output&gt;</code>, for
            example <code>$resources.image.attributes.tag</code>.
          </p>
        </Step>

        <Step n={4} id="use" title="End with Use"
          shot={<Shot file="use-step" alt="The Use step setting scanStatus on the picked image" caption="Use writes the change back to the record." />}>
          <p>
            Add a <strong>Use</strong> step as the last step. It records what changed on the picked resource, for
            example setting <code>scanStatus</code> to its new value. Because <code>scanStatus</code> is the type's
            State, people see the new value beside the resource straight away.
          </p>
        </Step>
      </Steps>

      <Callout kind="tip" title="You have built the whole lifecycle">
        <p>
          A resource type, a workflow that creates and registers, and a workflow that picks and uses. Next: <Link to="/tutorial/run">run a workflow</Link>.
        </p>
      </Callout>
    </>
  )
}
