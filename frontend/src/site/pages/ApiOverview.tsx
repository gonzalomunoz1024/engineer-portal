import { Link } from 'react-router-dom'
import { Button, Callout, CardGrid, CodeBlock, DocHeader, H2, LinkCard, NeedsReview, Table } from '../ui'

export function ApiOverview() {
  return (
    <>
      <DocHeader
        eyebrow="API documentation"
        title="API documentation"
        lead="Everything you can do in LightSpeed Studio is also an HTTP endpoint. This page explains how those endpoints are shaped, so you can predict the route for any resource type."
      />

      <H2 id="how-routes-work">One pattern for every resource type</H2>
      <p>
        LightSpeed does not have one fixed list of endpoints. Each <strong>resource type</strong> gets its own
        routes, generated from three things on the type: its <strong>service</strong>, its <strong>plural</strong> and
        its <strong>ID parameter</strong>. Each <strong>workflow</strong> on that type is one verb, and the verb decides the method.
      </p>
      <CodeBlock label="The pattern" code={`/api/v1/{service}/{plural}                         the collection\n/api/v1/{service}/{plural}/{id}                    one resource\n/api/v1/{service}/{plural}/{id}/actions/{verb}     a custom verb on one resource`} />
      <p>
        For the tutorial's example, service <code>artifactory</code>, plural <code>container-images</code> and
        ID parameter <code>imageId</code>, that gives:
      </p>
      <Table
        caption="Routes generated for the container-image resource type"
        head={['Workflow verb', 'Method', 'Route']}
        rows={[
          [<code>create</code>, 'POST', <code>/api/v1/artifactory/container-images</code>],
          [<code>read</code>, 'GET', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          [<code>update</code>, 'PATCH', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          [<code>delete</code>, 'DELETE', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          ['Custom verb, with a resource input', 'POST', <code>/api/v1/artifactory/container-images/{'{imageId}'}/actions/&lt;verb&gt;</code>],
          ['Custom verb, without one', 'POST', <code>/api/v1/artifactory/container-images/actions/&lt;verb&gt;</code>],
        ]}
      />
      <Callout kind="tip" title="Where to see the routes for your type">
        <p>
          In LightSpeed Studio, open the resource type and look at <strong>Generated Routes</strong>. That list is
          exactly where its workflows live. <Link to="/tutorial/resource-type#service-path-id">See it in the tutorial</Link>.
        </p>
      </Callout>

      <H2 id="first-call">Make your first call</H2>
      <ol>
        <li>Get a token. See <Link to="/api-docs/authentication">Authentication</Link>.</li>
        <li>Find the route for the resource type and verb you want, using the pattern above.</li>
        <li>Send the workflow's form inputs as the JSON body.</li>
      </ol>
      <CodeBlock
        label="Create a container image"
        code={`curl -X POST "https://<lightspeed-host>/api/v1/artifactory/container-images" \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "repository": "iaf-tutorial",\n    "name": "payments-api",\n    "tag": "1.4.2",\n    "environment": "dev"\n  }'`}
      />
      <NeedsReview>
        <p>
          The routes and methods on this page come from the existing tutorial. The host name, the request body
          and the responses are illustrative: no API specification was available when this was written.
        </p>
      </NeedsReview>

      <H2 id="next">Next</H2>
      <CardGrid cols={2}>
        <LinkCard to="/api-docs/authentication" title="Authentication" icon="shield">How to get a token and send it with a request.</LinkCard>
        <LinkCard to="/api-docs/reference" title="API reference" icon="code">Each endpoint with its parameters, body, responses and an example to copy.</LinkCard>
      </CardGrid>
      <div className="ls-actions">
        <Button to="/api-docs/reference">Open the API reference</Button>
      </div>
    </>
  )
}
