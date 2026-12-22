import { describe, it, expect } from 'vitest'
import { parseDisruption } from '../src/engine/parser'
import { propose, validate } from '../src/engine/scheduler'
import { noticeFor } from '../src/engine/notice'
import { INITIAL_LECTURES, FACULTY, VENUES } from '../src/engine/data'
import type { Block, Lecture, Disruption } from '../src/engine/types'

const d = (t: string): Disruption => { const r = parseDisruption(t); if (r.kind !== 'ok') throw new Error(`${t}: ${JSON.stringify(r)}`); return r.disruption }
const run = (texts: string[]) => {
  let lectures: Lecture[] = INITIAL_LECTURES, blocks: Block[] = [], last!: ReturnType<typeof propose>
  for (const t of texts) { last = propose(lectures, blocks, d(t)); expect(last.violations).toEqual([]); lectures = last.lectures; blocks = last.blocks }
  return last
}
const get = (ls: Lecture[], id: string) => ls.find(l => l.id === id)!

describe('understanding', () => {
  it.each([
    ['Patil sir is on leave after 11', 'patil', [1, 2]],
    ['Lab 2 computers are down today', 'lab2', [0, 1, 2]],
    ['Room 302 is unavailable from 12 to 1', '302', [2]],
    ['Kulkarni sir is unavailable after 12', 'kulkarni', [2]],
    ['deshmukh absent 11-1', 'deshmukh', [1, 2]],
    ['302 is occupied at 11', '302', [1]],
    ['Joshi sir is sick till 12', 'joshi', [0, 1]],
    ['Prof. Patil will not be available between 10 and 12', 'patil', [0, 1]],
  ])('%s', (t, id, periods) => { const x = d(t); expect(x.resources[0].id).toBe(id); expect(x.periods).toEqual(periods) })
  it.each(['Patil sir is on leave', 'The lab is down today', 'A room is occupied today', 'Sir is absent today', 'Sharma sir is on leave today',
    'Patil sir after 11', 'Patil is not on leave today', 'Patil is on leave tomorrow', 'Patil is absent in the afternoon', 'Room 305 is closed today',
    'Patil is absent and Lab 2 is down today', 'hello', 'Patil is absent from 12 to 11'])('asks: %s', t => expect(parseDisruption(t).kind).toBe('clarify'))
  it('outside hours', () => expect(parseDisruption('Patil is on leave after 2').kind).toBe('info'))
  it('every clarification option resolves or asks again, never throws', () => {
    for (const t of ['Patil sir is on leave', 'The lab is down today', 'A room is occupied today', 'Sir is absent today']) {
      const r = parseDisruption(t); if (r.kind !== 'clarify') throw 1
      for (const o of r.options) expect(parseDisruption(o.text).kind).toBe('ok')
    }
  })
})

describe('recovery', () => {
  it('Deshmukh covers SY-B DSA', () => {
    const p = run(['Patil sir is on leave after 11'])
    expect(p.changes).toHaveLength(1)
    expect(get(p.lectures, 'L3')).toMatchObject({ facultyId: 'deshmukh', venueId: '302', status: 'rescheduled' })
    expect(noticeFor(p.changes[0])).toContain("Today's DSA lecture from 11 AM to 12 PM will be conducted by Deshmukh sir in Room 302 instead of Patil sir")
  })
  it('lab only moves to a lab', () => expect(get(run(['Lab 2 computers are down today']).lectures, 'L2').venueId).toBe('lab1'))
  it('second disruption with no solution keeps the first fix', () => {
    const p = run(['Patil sir is on leave after 11', 'Kulkarni sir is unavailable after 11'])
    expect(get(p.lectures, 'L3').facultyId).toBe('deshmukh')
    expect(p.changes).toHaveLength(1)
    expect(p.changes[0].outcome).toBe('unresolved')
    expect(p.changes[0].reason).toContain('No teacher qualified for DBMS')
  })
  it('repairs an earlier fix', () => {
    const p = run(['Room 302 is unavailable after 11', 'Room 301 is unavailable after 11'])
    expect(get(p.lectures, 'L3').venueId).toBe('303')
    expect(p.changes.every(c => c.brokeEarlierFix)).toBe(true)
  })
  it('no lab left', () => expect(run(['Lab 2 is down today', 'Lab 1 is down today']).changes[0].outcome).toBe('unresolved'))
  it('does not report an on-hold lecture twice', () => expect(run(['Lab 2 is down today', 'Lab 1 is down today', 'Room 303 is closed today']).changes).toHaveLength(0))
  it('unaffected', () => expect(run(['Patil sir is on leave after 11', 'Kulkarni sir is unavailable after 12']).changes).toHaveLength(0))
})

it('never produces a clash, over every chain of three single-resource disruptions', () => {
  const resources = [...FACULTY.map(f => ({ type: 'faculty' as const, id: f.id })), ...VENUES.map(v => ({ type: 'venue' as const, id: v.id }))]
  const all = resources.flatMap(r => [[0], [1], [2], [1, 2], [0, 1, 2]].map(periods => ({ text: '', resources: [r], periods })))
  let n = 0
  const walk = (ls: Lecture[], bs: Block[], depth: number) => {
    for (const x of all) {
      const p = propose(ls, bs, x); n++
      if (p.violations.length || validate(p.lectures, p.blocks).length) throw new Error(JSON.stringify({ bs, x, v: p.violations }))
      if (depth < 3) walk(p.lectures, p.blocks, depth + 1)
    }
  }
  walk(INITIAL_LECTURES, [], 1)
  console.log('chains checked', n)
}, 120000)
