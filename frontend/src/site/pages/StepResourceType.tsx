import { Callout, DocHeader, H2, Shot, Step, Steps } from '../ui'

export function StepResourceType() {
  return (
    <>
      <DocHeader
        eyebrow="Step 1 of 4"
        title="Create the resource type"
        lead="Do this first. The New workflow form only lets you pick a resource type that already exists, and the endpoint of every workflow is generated from the type's path and id parameter."
      />
      <Callout title="Stuck on a section?">
        <p>Click <strong>How To</strong> at the top right of the form for a short walkthrough of each one.</p>
      </Callout>

      <Steps>
        <Step n={1} id="open-resource-types" title="Open Resource types"
          shot={<Shot file="resource-types-list" alt="The Resource types page in LightSpeed Studio, listing each type with its owner and service" caption="Resource types lists every type, its owner and the service it is grouped under." />}>
          <p>
            In the left sidebar, under <strong>Operate</strong>, click the tag icon <strong>Resource Types</strong>.
            You see every type the platform knows, with its owner and service.
          </p>
          <p>Check that your type doesn't exist already: search for it by name.</p>
        </Step>

        <Step n={2} id="name-it" title="Click New Resource Type and name it"
          shot={<Shot file="resource-type-identity" alt="The New Resource Type form with the noun, plural, display names, description and owner filled in" caption="Identity: noun, plural, display names, description and owner." />}>
          <p>Click <strong>New Resource Type</strong> (top right). Fill in the identity fields:</p>
          <ul>
            <li>
              <strong>Noun</strong> (required): the machine name, lowercase with dashes, singular.
              Examples: <code>container-image</code>, <code>virtual-machine</code>, <code>ibm-mq-queue</code>. You
              can't rename it later, and it becomes <code>metadata.noun</code> in every workflow.
            </li>
            <li><strong>Plural</strong> (required): filled in for you from the noun (<code>container-images</code>). Change it only when English disagrees.</li>
            <li><strong>Display Name</strong> and <strong>Display Plural</strong>: what people see in the console, for example <em>Container Image</em>.</li>
            <li><strong>Description</strong>: one sentence; it shows in the catalog.</li>
            <li><strong>Owner</strong> (required): your LeadDeveloper entitlement. Only its members can change the type.</li>
          </ul>
        </Step>

        <Step n={3} id="service-path-id" title="Pick the service, path and id parameter"
          shot={<Shot file="resource-type-routes" alt="The New Resource Type form showing the service, the path, the id parameter and the list of generated routes" caption="A new service, artifactory, and the generated routes that update live as you type the path and id parameter." />}>
          <ul>
            <li>
              <strong>Service</strong>: where the type sits in Studio's Services menu (Compute, Messaging,
              Storage...). It only groups types; it doesn't limit which resources are listed. Every type needs one:
              pick it, or choose <strong>New Service...</strong> to type your own, for
              example <code>artifactory</code> (saved lowercase, words joined by dashes). <strong>Back to List</strong> returns to the choices.
            </li>
            <li>
              <strong>Path</strong>: made for you from the service and plural, for
              example <code>/api/v1/artifactory/container-images</code>, and locked. To change it, change the service or plural.
            </li>
            <li><strong>ID Parameter</strong> (required): the path parameter for one resource, for example <code>imageId</code>.</li>
          </ul>
          <p>
            Watch <strong>Generated Routes</strong>: this is exactly where your workflows will
            live. <code>create</code> is <code>POST /api/v1/artifactory/container-images</code>; <code>read</code>, <code>update</code> (PATCH)
            and <code>delete</code> are on <code>/{'{imageId}'}</code>; a custom verb with a resource input
            is <code>POST .../{'{imageId}'}/actions/&lt;verb&gt;</code>; without one it is <code>POST .../actions/&lt;verb&gt;</code>.
          </p>
        </Step>

        <Step n={4} id="add-outputs" title="Add the outputs"
          shot={<Shot file="resource-type-outputs" alt="The outputs section of the New Resource Type form with five outputs, scanStatus marked as State" caption="Five outputs, with scanStatus used as State and shown in the In Studio preview." />}>
          <p>
            A resource is one instance of the type, like one container image. Its <strong>outputs</strong> are the
            attributes it gets when a workflow creates it. You only describe them here; nothing is filled in now.
            The create workflow's <strong>Register</strong> step passes the values, and other workflows read them
            as <code>$resources.image.attributes.&lt;output&gt;</code>.
          </p>
          <ul>
            <li>Click <strong>Add the First Output</strong> (then <strong>Add Output</strong> for each next one). The outputs are listed on the left; click one to edit it on the right.</li>
            <li><strong>Name</strong>: how workflows refer to it, in camelCase, for example <code>region</code> or <code>cpuCount</code>.</li>
            <li>
              <strong>Kind</strong>: <strong>Text</strong> (names, IDs, regions), <strong>Number</strong> (sizes and rates, 2.5 GB), <strong>Whole
              Number</strong> (counts, 8 CPUs), <strong>Yes / No</strong>, <strong>List</strong> (several values;
              choose what <strong>Each Item Is</strong>) or <strong>Object</strong> (outputs inside an output; <strong>Add an Output Inside</strong>).
            </li>
            <li><strong>Sample Value</strong> (optional): shows people writing workflows what a value looks like. It is not a default and is never filled in for you.</li>
            <li><strong>Required</strong>: a workflow can't create a resource without it.</li>
            <li>Have a JSON Schema or an API response already? <strong>Import JSON</strong>, paste, then <strong>Replace Outputs</strong>.</li>
          </ul>
          <p>
            <strong>State</strong> (optional): turn on <strong>Use as State</strong> on the one output that says how
            a resource is doing right now (here <code>scanStatus</code>). Only a text, number or yes/no output can
            be State. The <strong>In Studio</strong> line below the outputs shows it beside the resource's Lifecycle,
            which the platform tracks for you.
          </p>
          <p>
            For the example: <code>repository</code> (Text, Required, sample <em>iaf-tutorial</em>), <code>name</code> (Text,
            Required, sample <em>payments-api</em>), <code>tag</code> (Text, Required, sample <em>1.4.2</em>), <code>environment</code> (Text,
            sample <em>dev</em>) and <code>scanStatus</code> (Text, sample <em>NOT_SCANNED</em>, Use as State).
          </p>
        </Step>

        <Step n={5} id="review-and-create" title="Review the file, then Create"
          shot={
            <>
              <Shot file="resource-type-yaml" alt="The Show the File view with the ResourceType YAML for container-image" caption="Show the File: the exact ResourceType YAML that will be published." />
              <Shot file="resource-type-created" alt="The Resource types list with the new Container Images type in it" caption="The container-image type, published and listed." />
            </>
          }>
          <p>
            Open <strong>Show the File</strong> to see the YAML the form writes. It is a <code>kind: ResourceType</code> document;
            this is what is stored in the configuration repository. Then click <strong>Create</strong>.
          </p>
          <p>
            The new type appears in the list immediately. If it can't be published, the form shows the reason in
            red instead; when a change request holds it, a <strong>View Change Request</strong> button takes you there.
          </p>
        </Step>
      </Steps>

      <H2 id="common-mistakes">Common mistakes</H2>
      <ul>
        <li><strong>Plural noun</strong> (<code>container-images</code>) as the Noun: the noun is singular.</li>
        <li><strong>Path that repeats the noun with an id</strong> (<code>/artifactory/container-images/{'{imageId}'}</code>): the path is the collection; the id parameter is separate.</li>
        <li><strong>Outputs named like the API's wrapper</strong> (<code>data</code>, <code>body</code>): name the attributes themselves.</li>
        <li><strong>Expecting to edit the noun later</strong>: you can't. Create a new type instead.</li>
      </ul>
    </>
  )
}
