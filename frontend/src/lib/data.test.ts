import { describe, expect, it } from 'vitest'
import { applyTransform, fieldPaths, firstCollectionPath, getPath, humanize, suggest, toneOf } from './data'

const health = {
  checkedAt: '2026-12-04T10:00:00Z',
  components: [
    { name: 'OPA', status: 'healthy', latencyMs: 9, owner: { team: 'core' } },
    { name: 'Registry', status: 'degraded', latencyMs: 640, owner: { team: 'infra' } },
  ],
}

describe('data helpers', () => {
  it('reads paths through objects and arrays', () => {
    expect(getPath(health, 'components[1].owner.team')).toBe('infra')
    expect(getPath(health, 'components.0.name')).toBe('OPA')
    expect(getPath(health, 'missing.deep')).toBeUndefined()
    expect(getPath(health, '')).toBe(health)
  })

  it('runs JSONata transforms into plain JSON', async () => {
    expect(await applyTransform('components[status="degraded"].name', health)).toBe('Registry')
    expect(await applyTransform('$sum(components.latencyMs)', health)).toBe(649)
    expect(await applyTransform('  ', health)).toBe(health)
  })

  it('lists bindable fields, flattening nested objects', () => {
    expect(fieldPaths(health.components)).toEqual(['name', 'status', 'latencyMs', 'owner.team'])
  })

  it('finds the first collection to offer as the transform', () => {
    expect(firstCollectionPath(health)).toBe('components')
    expect(firstCollectionPath({ data: { items: [{ a: 1 }] } })).toBe('data.items')
    expect(firstCollectionPath({ a: 1 })).toBeUndefined()
  })

  it('maps status words to tones', () => {
    expect(toneOf('healthy')).toBe('ok')
    expect(toneOf('Unhealthy')).toBe('error')
    expect(toneOf('FAILED')).toBe('error')
    expect(toneOf('degraded')).toBe('warning')
    expect(toneOf('inactive')).toBe('muted')
    expect(toneOf(42)).toBe('muted')
    expect(toneOf('succeeded')).toBe('ok')
    expect(toneOf('blocked')).toBe('error')
    expect(toneOf('provisioning')).toBe('warning')
    expect(toneOf('retired')).toBe('muted')
  })

  it('suggests a status grid first for named statuses', () => {
    const s = suggest(health.components)
    expect(s[0].type).toBe('status')
    expect(s[0].options.bind).toEqual({ name: 'name', status: 'status' })
    expect(s.map((x) => x.type)).toContain('table')
  })

  it('suggests a number for a single value and humanizes keys', () => {
    expect(suggest(7)[0].type).toBe('stat')
    expect(humanize('owner.lastDeployedAt')).toBe('Last Deployed At')
    expect(humanize('pass_rate')).toBe('Pass rate')
  })
})

