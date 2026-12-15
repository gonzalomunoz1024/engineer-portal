import { Link } from 'react-router-dom'
import { DocHeader, H2, NeedsReview } from '../ui'

export function Faq() {
  return (
    <>
      <DocHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        lead="Short answers to the questions new engineers ask most."
      />
      <NeedsReview>
        <p>
          The existing tutorial has its own FAQ, which was not available when this page was written. These
          answers are taken from the tutorial steps. Add the original questions here.
        </p>
      </NeedsReview>

      <H2 id="type-not-listed">Why can't I pick my resource type in the New workflow form?</H2>
      <p>
        The form only offers types that already exist. Create the type first
        (<Link to="/tutorial/resource-type">step 1</Link>). If you clicked Create and it is still missing, the
        form shows the reason in red, or a <strong>View Change Request</strong> button when a change request is holding it.
      </p>

      <H2 id="rename-noun">Can I rename the noun later?</H2>
      <p>No. The noun becomes <code>metadata.noun</code> in every workflow. Create a new resource type instead.</p>

      <H2 id="need-credentials">Do I have to set up credentials?</H2>
      <p>Only if the API you call needs sign-in. If it doesn't, skip <Link to="/tutorial/credentials">step 2</Link>.</p>

      <H2 id="where-secrets">Where do I put the client secret?</H2>
      <p>
        In HashiCorp Vault, under the <code>/BPE/</code> path. Never in LightSpeed Studio, a workflow, a ticket,
        chat or email. In Studio you create a reference to the Vault path, and the platform reads the secret when a step runs.
      </p>

      <H2 id="register-vs-use">What is the difference between Register and Use?</H2>
      <p>
        <strong>Register</strong> ends a create workflow: it adds a new record to the resource
        registry. <strong>Use</strong> ends every other workflow: it writes a change to a record that someone picked.
      </p>

      <H2 id="two-create-workflows">Can a resource type have two create workflows?</H2>
      <p>No. The noun and verb pair is unique: only one workflow answers "create container image".</p>

      <H2 id="change-path">How do I change a resource type's path?</H2>
      <p>The path is made from the service and the plural, and locked. Change one of those and the path follows.</p>

      <H2 id="state">What is State?</H2>
      <p>
        The one output that says how a resource is doing right now, such as <code>scanStatus</code>. It is shown
        beside the resource's Lifecycle, which the platform tracks for you. Only a text, number or yes/no output can be State.
      </p>

      <H2 id="sample-value">Is a Sample Value a default?</H2>
      <p>No. It only shows people writing workflows what a value looks like. It is never filled in for you.</p>
    </>
  )
}
