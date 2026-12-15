import { Link } from 'react-router-dom'
import { Callout, DocHeader, Flow, H2, NeedsReview, Shot, Step, Steps } from '../ui'

export function StepCreateWorkflow() {
  return (
    <>
      <DocHeader
        eyebrow="Step 3 of 4"
        title="Create the workflow"
        lead="Define your form inputs, call your API, and end with Register so the platform tracks what you made."
      />
      <NeedsReview>
        <p>
          The outline of this step comes from the existing tutorial. The click-by-click wording below was written
          without the original page, so button and field names need to be checked against LightSpeed Studio.
        </p>
      </NeedsReview>

      <H2 id="what-a-create-workflow-does">What a create workflow does</H2>
      <Flow
        label="The parts of a create workflow"
        items={[
          { title: 'Form inputs', sub: 'what the person fills in' },
          { title: 'HTTP step', sub: 'calls your API' },
          { title: 'Register', sub: 'adds to registry', tone: 'ok' },
        ]}
      />
      <p>
        A workflow is one verb on one resource type. This one is <code>create</code> on <code>container-image</code>.
        Because only one workflow can answer "create container image", the pair is unique, and its endpoint
        is the one you saw under Generated Routes in step 1: <code>POST /api/v1/artifactory/container-images</code>.
      </p>

      <Steps>
        <Step n={1} id="new-workflow" title="Start a new workflow on your resource type"
          shot={<Shot file="workflow-new" alt="The New workflow form with the container-image resource type and the create verb chosen" caption="New workflow: choose the resource type and the verb." />}>
          <p>
            Open <strong>Workflows</strong> and start a new workflow. Choose the resource type you made in
            step 1, <code>container-image</code>, and the verb <code>create</code>.
          </p>
          <p>
            Your type is not in the list? The form only offers resource types that already
            exist. <Link to="/tutorial/resource-type">Go back to step 1</Link> and check that the type was created.
          </p>
        </Step>

        <Step n={2} id="form-inputs" title="Define the form inputs"
          shot={<Shot file="workflow-inputs" alt="The workflow's inputs: repository, name, tag and environment" caption="The inputs become the form a person fills in to run the workflow." />}>
          <p>
            Inputs are the questions the workflow asks whoever runs it. For the example, add what your API needs to
            create an image: <code>repository</code>, <code>name</code>, <code>tag</code> and <code>environment</code>.
          </p>
          <p>Ask only for what the API cannot work out by itself. Every input is one more thing a person has to get right.</p>
        </Step>

        <Step n={3} id="call-your-api" title="Call your API"
          shot={<Shot file="workflow-http-step" alt="An HTTP step that calls the image service, with the Authorization tab showing the token reference" caption="The HTTP step, with the credential chosen on its Authorization tab." />}>
          <p>Add an <strong>HTTP step</strong> that sends the inputs to your API and creates the image.</p>
          <p>
            If your API needs sign-in, open the step's <strong>Authorization</strong> tab and choose the reference
            from step 2. In the YAML it reads <code>credential: token:image-service-token</code>. The platform
            fetches the secret from Vault when the step runs; the workflow never holds it.
          </p>
        </Step>

        <Step n={4} id="register" title="End with Register"
          shot={<Shot file="workflow-register" alt="The Register step mapping the API response to the resource type's outputs" caption="Register passes a value for each output of the resource type." />}>
          <p>
            Add a <strong>Register</strong> step as the last step. It adds the new image to the resource registry
            and passes a value for each output you described in step 1: <code>repository</code>, <code>name</code>, <code>tag</code>, <code>environment</code> and <code>scanStatus</code>.
          </p>
          <p>Outputs marked <strong>Required</strong> on the resource type must get a value here, or the resource can't be created.</p>
        </Step>
      </Steps>

      <Callout kind="tip" title="Why Register matters">
        <p>
          Without it, your API creates the image but the platform has no record of it, so no other workflow can
          pick it. Registering is what makes step 4 possible.
        </p>
      </Callout>
    </>
  )
}
