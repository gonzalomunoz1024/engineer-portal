import { Link } from 'react-router-dom'
import { Callout, DocHeader, Flow, H2, Shot, Step, Steps, Table } from '../ui'

export function StepCredentials() {
  return (
    <>
      <DocHeader
        eyebrow="Step 2 of 4 · Optional"
        title="Connect credentials, only if your API needs them"
        lead="Skip this step if your API needs no sign-in. Use it when your API requires an OAuth bearer token or Basic authentication."
      />
      <p>
        Secrets always stay in <strong>HashiCorp Vault</strong>. In LightSpeed Studio you only create a named
        reference that points to the Vault path.
      </p>
      <p>No sign-in on your API? <Link to="/tutorial/create-workflow">Skip to step 3: create the workflow</Link>.</p>

      <H2 id="how-credentials-work">How credentials work</H2>
      <Flow
        label="How a credential reaches a workflow step"
        items={[
          { title: 'Vault', sub: '/BPE/ path' },
          { title: 'Orchestrator', sub: 'reads at run time' },
          { title: 'Token reference', sub: 'token:<name>' },
          { title: 'HTTP step', sub: 'Authorization tab' },
        ]}
      />
      <ul>
        <li>Secrets live in <strong>HashiCorp Vault</strong> under the <code>/BPE/</code> path. You never type a secret into LightSpeed Studio, a workflow, a ticket, chat, or email.</li>
        <li>At run time, the platform reads <code>client-id</code> and <code>client-secret</code> from Vault and requests a short-lived token from the IDP automatically.</li>
        <li>No deployment or restart is needed: once the secret is in Vault and referenced here, any workflow you own can use it.</li>
      </ul>

      <Steps>
        <Step n={1} id="get-vault-path" title="Get the Vault path and keys">
          <p>Before opening LightSpeed Studio, make sure you have two details from your platform team:</p>
          <Table
            caption="What you need from your platform team"
            head={['What you need', 'Example', 'Notes']}
            rows={[
              ['Vault secret path', <code>&lt;your-app&gt;/BPE/non-prod/image-service/dev</code>, 'One path per environment (dev, SIT, prod).'],
              ['Field keys at that path', <><code>client-id</code>, <code>client-secret</code></>, 'Standard defaults; note if yours use different key names.'],
            ]}
          />
          <Callout kind="warning" title="Never paste a secret">
            <p>
              Never paste a client secret or API key into a workflow, ticket, chat, or email. Always store it in
              Vault under <code>/BPE/</code> and reference it here.
            </p>
          </Callout>
        </Step>

        <Step n={2} id="new-token" title="Open Credentials and click New Token"
          shot={<Shot file="credentials-list" alt="The Credentials page in LightSpeed Studio with the New Token button at the top right" caption="Admin, then Credentials: click New Token in the top right." />}>
          <p>
            In the left sidebar, go to <strong>Admin</strong>, then <strong>Credentials</strong>, then click the
            red <strong>New Token</strong> button in the top right.
          </p>
          <p>Nothing on this page can read or reveal a secret value. It only lists where each secret lives and which team owns it.</p>
        </Step>

        <Step n={3} id="token-details" title="Fill in the token details"
          shot={<Shot file="credentials-new-token" alt="The New Token form with Name, Vault Location and Token Generator sections" caption="New Token: fill in Name, Vault Location, and Token Generator." />}>
          <p>Enter the details for your credential reference:</p>
          <ul>
            <li><strong>Name</strong>: a lowercase name with dashes, for example <code>image-service-token</code>. Workflows will pick it as <code>token:image-service-token</code>.</li>
            <li><strong>Authorization</strong>: choose <strong>IDP Bearer Token</strong> (most APIs) or <strong>Basic</strong>.</li>
            <li><strong>Secret Path</strong>: paste your Vault path from step 1.</li>
            <li><strong>Client ID Key</strong> and <strong>Secret Key</strong>: keep the defaults <code>client-id</code> and <code>client-secret</code> unless your Vault entry uses other names.</li>
            <li>
              <strong>IDP Base URL</strong> and <strong>Token Endpoint</strong>: enter the approved HTTPS origin of
              your identity provider and choose <code>/oauth/token</code> or <code>/oauth2/token</code>.
            </li>
          </ul>
        </Step>

        <Step n={4} id="create-token" title="Create the token reference">
          <p>
            Click <strong>Create Token</strong>. The reference appears in the Credentials list, and you can now
            choose it on the Authorization tab of an HTTP step as <code>token:image-service-token</code>.
          </p>
        </Step>
      </Steps>
    </>
  )
}
