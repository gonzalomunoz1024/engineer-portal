import { DocHeader, H2, Table } from '../ui'

export function TutorialReference() {
  return (
    <>
      <DocHeader
        eyebrow="Reference"
        title="Reference"
        lead="The fields, routes and expressions from the tutorial, on one page."
      />

      <H2 id="generated-routes">Generated routes</H2>
      <p>
        A resource type's path and id parameter decide where its workflows live. The example type has the
        path <code>/api/v1/artifactory/container-images</code> and the id parameter <code>imageId</code>.
      </p>
      <Table
        caption="Routes generated for a resource type"
        head={['Verb', 'Method', 'Route']}
        rows={[
          [<code>create</code>, 'POST', <code>/api/v1/artifactory/container-images</code>],
          [<code>read</code>, 'GET', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          [<code>update</code>, 'PATCH', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          [<code>delete</code>, 'DELETE', <code>/api/v1/artifactory/container-images/{'{imageId}'}</code>],
          ['Custom verb, with a resource input', 'POST', <code>/api/v1/artifactory/container-images/{'{imageId}'}/actions/&lt;verb&gt;</code>],
          ['Custom verb, without one', 'POST', <code>/api/v1/artifactory/container-images/actions/&lt;verb&gt;</code>],
        ]}
      />

      <H2 id="resource-type-fields">Resource type fields</H2>
      <Table
        caption="Fields of a resource type"
        head={['Field', 'Required', 'What it is']}
        rows={[
          ['Noun', 'Yes', <>Machine name: lowercase, dashes, singular. Cannot be renamed. Becomes <code>metadata.noun</code>.</>],
          ['Plural', 'Yes', 'Filled in from the noun. Used in the path.'],
          ['Display Name, Display Plural', 'No', 'What people see in the console.'],
          ['Description', 'No', 'One sentence, shown in the catalog.'],
          ['Owner', 'Yes', 'Your LeadDeveloper entitlement. Only its members can change the type.'],
          ['Service', 'Yes', 'Groups the type in the Services menu. Does not limit which resources are listed.'],
          ['Path', 'Automatic', 'Made from the service and plural, and locked.'],
          ['ID Parameter', 'Yes', <>The path parameter for one resource, for example <code>imageId</code>.</>],
        ]}
      />

      <H2 id="output-kinds">Output kinds</H2>
      <Table
        caption="Kinds of output"
        head={['Kind', 'Use it for', 'Can be State']}
        rows={[
          ['Text', 'Names, IDs, regions', 'Yes'],
          ['Number', 'Sizes and rates, such as 2.5 GB', 'Yes'],
          ['Whole Number', 'Counts, such as 8 CPUs', 'Yes'],
          ['Yes / No', 'A flag', 'Yes'],
          ['List', 'Several values; choose what each item is', 'No'],
          ['Object', 'Outputs inside an output', 'No'],
        ]}
      />

      <H2 id="expressions">Expressions and YAML terms</H2>
      <Table
        caption="Expressions and YAML terms"
        head={['You write', 'It means']}
        rows={[
          [<code>kind: ResourceType</code>, 'The document the New Resource Type form writes to the configuration repository.'],
          [<code>metadata.noun</code>, 'The resource type a workflow belongs to.'],
          [<code>x-resource</code>, 'Marks a workflow input that picks a record from the resource registry.'],
          [<code>$resources.&lt;input&gt;</code>, 'The record picked by that input.'],
          [<code>$resources.&lt;input&gt;.attributes.&lt;output&gt;</code>, 'One output of the picked record.'],
          [<code>credential: token:&lt;name&gt;</code>, 'The credential reference an HTTP step signs in with.'],
        ]}
      />

      <H2 id="credential-fields">Credential fields</H2>
      <Table
        caption="Fields of a token reference"
        head={['Field', 'What it is']}
        rows={[
          ['Name', <>Lowercase with dashes. Workflows use it as <code>token:&lt;name&gt;</code>.</>],
          ['Authorization', 'IDP Bearer Token (most APIs) or Basic.'],
          ['Secret Path', <>The Vault path under <code>/BPE/</code>. One per environment.</>],
          ['Client ID Key, Secret Key', <>Defaults: <code>client-id</code>, <code>client-secret</code>.</>],
          ['IDP Base URL, Token Endpoint', <>The approved HTTPS origin, and <code>/oauth/token</code> or <code>/oauth2/token</code>.</>],
        ]}
      />
    </>
  )
}
