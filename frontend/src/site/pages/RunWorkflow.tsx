import { Link } from 'react-router-dom'
import { DocHeader, H2, NeedsReview, Shot, Step, Steps } from '../ui'

export function RunWorkflow() {
  return (
    <>
      <DocHeader
        eyebrow="After the four steps"
        title="Run a workflow"
        lead="Run the workflows you built and check that the resource is recorded the way you expect."
      />
      <NeedsReview>
        <p>
          The existing tutorial has a Run section that was not available when this page was written. This page is
          a placeholder built from the rest of the tutorial; replace it with the original text and screenshots.
        </p>
      </NeedsReview>

      <Steps>
        <Step n={1} id="run-create" title="Run the create workflow"
          shot={<Shot file="run-create" alt="The form of the create container image workflow, filled in and ready to run" caption="The workflow's inputs are the form you fill in." />}>
          <p>
            Open the create workflow for <code>container-image</code>, fill in the form (<code>repository</code>, <code>name</code>, <code>tag</code>, <code>environment</code>) and run it.
          </p>
        </Step>
        <Step n={2} id="check-registry" title="Check the resource was registered"
          shot={<Shot file="run-registered" alt="The new container image listed among the resources, with its State" caption="The new image, with its outputs and State." />}>
          <p>
            When the run finishes, the new image is in the resource registry with the outputs the Register step
            passed, and <code>scanStatus</code> shown as its State.
          </p>
        </Step>
        <Step n={3} id="run-update" title="Run the second workflow on it"
          shot={<Shot file="run-update" alt="The second workflow with the new image chosen in its resource input" caption="The resource input offers the image you just created." />}>
          <p>Open the workflow from step 4, pick the image you just created, and run it. The Use step updates the record.</p>
        </Step>
      </Steps>

      <H2 id="from-the-api">Run it from the API instead</H2>
      <p>
        Every workflow is also an endpoint, at the route generated for its resource type and verb.
        See <Link to="/api-docs">API documentation</Link> for how to call it.
      </p>
    </>
  )
}
