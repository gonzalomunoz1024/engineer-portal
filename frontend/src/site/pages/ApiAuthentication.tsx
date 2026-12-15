import { CodeBlock, DocHeader, H2, NeedsReview, Table } from '../ui'

export function ApiAuthentication() {
  return (
    <>
      <DocHeader
        eyebrow="API documentation"
        title="Authentication"
        lead="Every request carries a short-lived bearer token. You get the token from the identity provider, then send it in the Authorization header."
      />
      <NeedsReview>
        <p>
          This page was written without the LightSpeed API specification. It assumes the API takes an OAuth
          bearer token from the enterprise identity provider, the same kind of token LightSpeed workflows use to
          call other APIs. Confirm the token endpoint, the grant type, the scopes and how a team gets a client id.
        </p>
      </NeedsReview>

      <H2 id="get-a-token">1. Get a token</H2>
      <p>Ask the identity provider for a token with your client id and client secret. Keep both in Vault, never in code or a ticket.</p>
      <CodeBlock
        label="Request a token"
        code={`TOKEN=$(curl -s -X POST "https://<idp-host>/oauth2/token" \\\n  -u "$CLIENT_ID:$CLIENT_SECRET" \\\n  -d "grant_type=client_credentials" | jq -r .access_token)`}
      />

      <H2 id="send-the-token">2. Send it with each request</H2>
      <CodeBlock
        label="Read a container image"
        code={`curl "https://<lightspeed-host>/api/v1/artifactory/container-images/img-7f3a2c" \\\n  -H "Authorization: Bearer $TOKEN"`}
      />

      <H2 id="when-it-fails">When it fails</H2>
      <Table
        caption="Authentication errors"
        head={['Status', 'What it means', 'What to do']}
        rows={[
          [<span className="ls-status">401</span>, 'The token is missing or has expired.', 'Request a new token and send the call again.'],
          [<span className="ls-status">403</span>, 'The token is valid, but you are not allowed to run this workflow.', 'Check that you are a member of the entitlement that owns or may use the resource type.'],
        ]}
      />
    </>
  )
}
