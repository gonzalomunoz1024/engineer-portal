import { useEffect, useState } from 'react'
import { CodeBlock, DocHeader, NeedsReview, Table } from '../ui'

/**
 * The API reference, drawn from an OpenAPI document at /lightspeed/openapi.json.
 * Replace that file with the real specification and this page follows; nothing here names an endpoint.
 */
type Schema = { $ref?: string; type?: string; description?: string; example?: unknown; required?: string[]; properties?: Record<string, Schema> }
type Param = { name: string; in: string; required?: boolean; description?: string; schema?: Schema; example?: unknown }
type Body = { content?: Record<string, { schema?: Schema }> }
type Operation = { operationId?: string; summary?: string; description?: string; parameters?: Param[]; requestBody?: Body; responses?: Record<string, Body & { description?: string }> }
type Spec = { info?: { title?: string; description?: string; version?: string }; servers?: { url: string }[]; paths?: Record<string, Record<string, Operation>>; components?: { schemas?: Record<string, Schema> } }

const METHODS = ['get', 'post', 'put', 'patch', 'delete']

export function ApiReference() {
  const [spec, setSpec] = useState<Spec | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    fetch('/lightspeed/openapi.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: Spec) => live && setSpec(s))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  const ops = spec
    ? Object.entries(spec.paths ?? {}).flatMap(([path, item]) => METHODS.filter((m) => item[m]).map((m) => ({ path, method: m, op: item[m] })))
    : []
  const server = spec?.servers?.[0]?.url ?? ''

  return (
    <>
      <DocHeader
        eyebrow="API documentation"
        title="API reference"
        lead="Each endpoint with its parameters, request body, responses and an example you can copy."
      />
      <NeedsReview>
        <p>
          This reference shows one example resource type, <code>container-image</code>. The routes and methods
          are the ones LightSpeed generates; the request and response bodies are illustrative. The page is drawn
          from <code>lightspeed/openapi.json</code>: replace that file with the real OpenAPI document and the page follows.
        </p>
      </NeedsReview>

      {failed && <p role="alert">The API reference could not be loaded. Reload the page to try again.</p>}
      {!spec && !failed && <p role="status">Loading the API reference…</p>}

      {spec && (
        <>
          <p><strong>Base URL:</strong> <code>{server}</code></p>
          {ops.map(({ path, method, op }) => (
            <OperationCard key={method + path} spec={spec} server={server} path={path} method={method} op={op} />
          ))}
        </>
      )}
    </>
  )
}

function resolve(spec: Spec, s?: Schema): Schema | undefined {
  if (!s?.$ref) return s
  return spec.components?.schemas?.[s.$ref.split('/').pop() ?? '']
}

function exampleOf(spec: Spec, schema?: Schema): unknown {
  const s = resolve(spec, schema)
  if (!s) return undefined
  if (s.example !== undefined) return s.example
  if (s.properties) return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, exampleOf(spec, v)]))
  return s.type === 'number' || s.type === 'integer' ? 0 : s.type === 'boolean' ? false : 'string'
}

function jsonSchema(body?: Body): Schema | undefined {
  return body?.content?.['application/json']?.schema
}

function OperationCard({ spec, server, path, method, op }: { spec: Spec; server: string; path: string; method: string; op: Operation }) {
  const id = op.operationId ?? `${method}-${path}`.replace(/[^a-z0-9]+/gi, '-')
  const bodySchema = resolve(spec, jsonSchema(op.requestBody))
  const bodyExample = bodySchema ? exampleOf(spec, bodySchema) : undefined
  const url = server + path.replace(/\{(\w+)\}/g, (_, name: string) => String(op.parameters?.find((p) => p.name === name)?.example ?? `{${name}}`))
  const curl = [
    `curl -X ${method.toUpperCase()} "${url}"`,
    `  -H "Authorization: Bearer $TOKEN"`,
    ...(bodyExample !== undefined ? [`  -H "Content-Type: application/json"`, `  -d '${JSON.stringify(bodyExample, null, 2)}'`] : []),
  ].join(' \\\n')
  const responses = Object.entries(op.responses ?? {})
  const ok = responses.find(([code]) => code.startsWith('2'))
  const okExample = ok ? exampleOf(spec, jsonSchema(ok[1])) : undefined

  return (
    <section className="ls-op" id={id} aria-labelledby={`${id}-title`}>
      <div className="ls-op-head">
        <h2 id={`${id}-title`} data-toc>{op.summary ?? `${method.toUpperCase()} ${path}`}</h2>
        <span className={`ls-method is-${method}`}>{method.toUpperCase()}</span>
        <span className="ls-op-path">{path}</span>
      </div>
      <div className="ls-op-body">
        <div>
          {op.description && <p>{op.description}</p>}
          {op.parameters && op.parameters.length > 0 && (
            <>
              <h3>Path parameters</h3>
              <Table
                caption={`Parameters of ${op.summary}`}
                head={['Name', 'Type', 'Description']}
                rows={op.parameters.map((p) => [<><code>{p.name}</code>{p.required && <span className="ls-required">required</span>}</>, p.schema?.type ?? 'string', p.description ?? ''])}
              />
            </>
          )}
          {bodySchema?.properties && (
            <>
              <h3>Request body</h3>
              <Table
                caption={`Request body of ${op.summary}`}
                head={['Field', 'Type', 'Description']}
                rows={Object.entries(bodySchema.properties).map(([name, s]) => [
                  <><code>{name}</code>{bodySchema.required?.includes(name) && <span className="ls-required">required</span>}</>,
                  s.type ?? 'object',
                  s.description ?? '',
                ])}
              />
            </>
          )}
          <h3>Responses</h3>
          <Table
            caption={`Responses of ${op.summary}`}
            head={['Status', 'Meaning']}
            rows={responses.map(([code, r]) => [<span className="ls-status">{code}</span>, r.description ?? ''])}
          />
        </div>
        <div>
          <CodeBlock label="Example request" code={curl} />
          {ok && okExample !== undefined && <CodeBlock label={`Example response (${ok[0]})`} code={JSON.stringify(okExample, null, 2)} />}
        </div>
      </div>
    </section>
  )
}
