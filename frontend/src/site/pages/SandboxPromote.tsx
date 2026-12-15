import { DocHeader, H2, NeedsReview } from '../ui'

export function SandboxPromote() {
  return (
    <>
      <DocHeader
        eyebrow="After the four steps"
        title="Sandbox and promote"
        lead="Try a workflow where a mistake is cheap, then make it available to the people who will use it."
      />
      <NeedsReview>
        <p>
          The existing tutorial has a Sandbox &amp; Promote section that was not available when this page was
          written. Nothing below describes real screens yet. Replace this page with the original text and screenshots.
        </p>
      </NeedsReview>

      <H2 id="what-belongs-here">What this page will cover</H2>
      <ul>
        <li>How to run a workflow in the sandbox, and what the sandbox does and does not touch.</li>
        <li>What to check before promoting.</li>
        <li>How to promote a workflow, who approves it, and where to see the change request.</li>
        <li>How to roll back.</li>
      </ul>
    </>
  )
}
