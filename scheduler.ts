import { FACULTY, VENUES, PERIODS, CLASS_STRENGTH } from './data'
import type { Block, Change, Disruption, Faculty, Lecture, Proposal, Rejection, ResourceType, Venue } from './types'

export const facultyById = (id: string): Faculty => FACULTY.find(f => f.id === id)!
export const venueById = (id: string): Venue => VENUES.find(v => v.id === id)!
export const facultyLabel = (id: string) => `${facultyById(id).name} ${facultyById(id).title}`

export const isBlocked = (blocks: Block[], type: ResourceType, id: string, period: number) =>
  blocks.some(b => b.type === type && b.id === id && b.periods.includes(period))

const venueSuits = (v: Venue, l: Lecture) =>
  (l.labType ? v.kind === 'lab' && v.labType === l.labType : v.kind === 'room') && v.seats >= CLASS_STRENGTH[l.cls]

/** Independent hard-constraint check. Every timetable must return [] before it can be applied. */
export function validate(lectures: Lecture[], blocks: Block[]): string[] {
  const out: string[] = []
  const active = lectures.filter(l => l.status !== 'onhold')
  for (const p of PERIODS) {
    const slot = active.filter(l => l.period === p.id)
    slot.forEach((a, i) => slot.slice(i + 1).forEach(b => {
      if (a.facultyId === b.facultyId) out.push(`${facultyById(a.facultyId).name} is double-booked at ${p.label}`)
      if (a.venueId === b.venueId) out.push(`${venueById(a.venueId).name} is double-booked at ${p.label}`)
      if (a.cls === b.cls) out.push(`${a.cls} is double-booked at ${p.label}`)
    }))
  }
  for (const l of active) {
    const f = facultyById(l.facultyId), v = venueById(l.venueId)
    if (isBlocked(blocks, 'faculty', f.id, l.period)) out.push(`${f.name} is unavailable for ${l.cls} ${l.subject}`)
    if (isBlocked(blocks, 'venue', v.id, l.period)) out.push(`${v.name} is unavailable for ${l.cls} ${l.subject}`)
    if (!f.qualified.includes(l.course)) out.push(`${f.name} is not qualified to teach ${l.course}`)
    if (!venueSuits(v, l)) out.push(`${v.name} does not suit ${l.cls} ${l.subject}`)
  }
  return out
}

type Slot = { facultyId: string; venueId: string } | null

const isBroken = (l: Lecture, blocks: Block[]) =>
  l.status === 'onhold' || isBlocked(blocks, 'faculty', l.facultyId, l.period) || isBlocked(blocks, 'venue', l.venueId, l.period)

/** Exhaustive search of one period. Order of priority: hold as few lectures as possible, then move as little as possible. */
function solvePeriod(slot: Lecture[], blocks: Block[]): Slot[] {
  const domains = slot.map(l => {
    const broken = isBroken(l, blocks)
    // Untouched lectures are the most expensive to move, earlier rescues next, broken ones cheapest.
    const weight = broken ? 10 : l.status === 'rescheduled' ? 100 : 120
    const options: { value: Slot; cost: number }[] = []
    for (const f of FACULTY) {
      if (!f.qualified.includes(l.course) || isBlocked(blocks, 'faculty', f.id, l.period)) continue
      for (const v of VENUES) {
        if (!venueSuits(v, l) || isBlocked(blocks, 'venue', v.id, l.period)) continue
        const cost = (f.id !== l.facultyId ? weight : 0) + (v.id !== l.venueId ? weight : 0)
        options.push({ value: { facultyId: f.id, venueId: v.id }, cost })
      }
    }
    if (broken) options.push({ value: null, cost: 10000 }) // a working lecture is never dropped
    return options.sort((a, b) => a.cost - b.cost)
  })

  let best: Slot[] | null = null
  let bestCost = Infinity
  const picked: Slot[] = []
  const usedF = new Set<string>(), usedV = new Set<string>()
  const search = (i: number, cost: number) => {
    if (cost >= bestCost) return
    if (i === slot.length) { best = [...picked]; bestCost = cost; return }
    for (const o of domains[i]) {
      const v = o.value
      if (v && (usedF.has(v.facultyId) || usedV.has(v.venueId))) continue
      picked.push(v)
      if (v) { usedF.add(v.facultyId); usedV.add(v.venueId) }
      search(i + 1, cost + o.cost)
      picked.pop()
      if (v) { usedF.delete(v.facultyId); usedV.delete(v.venueId) }
    }
  }
  search(0, 0)
  return best!
}

const busyWith = (lectures: Lecture[], l: Lecture, key: 'facultyId' | 'venueId', id: string) =>
  lectures.find(o => o.id !== l.id && o.period === l.period && o.status !== 'onhold' && o[key] === id)

function rejectFaculty(l: Lecture, after: Lecture[], blocks: Block[], chosen?: string): Rejection[] {
  return FACULTY.filter(f => f.id !== chosen).map(f => {
    const clash = busyWith(after, l, 'facultyId', f.id)
    const why = isBlocked(blocks, 'faculty', f.id, l.period) ? 'unavailable in this period'
      : !f.qualified.includes(l.course) ? `not qualified to teach ${l.course}`
      : clash ? `already teaching ${clash.cls} ${clash.subject}`
      : chosen ? 'also valid, ranked lower' : 'free, but no suitable venue is left'
    return { name: f.name, why }
  })
}

function rejectVenue(l: Lecture, after: Lecture[], blocks: Block[], chosen?: string): Rejection[] {
  return VENUES.filter(v => v.id !== chosen && (l.labType ? v.kind === 'lab' : v.kind === 'room')).map(v => {
    const clash = busyWith(after, l, 'venueId', v.id)
    const why = isBlocked(blocks, 'venue', v.id, l.period) ? 'unavailable in this period'
      : !venueSuits(v, l) ? 'does not meet the lab type or seating need'
      : clash ? `occupied by ${clash.cls} ${clash.subject}`
      : chosen ? 'also valid, ranked lower' : 'free, but no eligible teacher is left'
    return { name: v.name, why }
  })
}

function causeOf(l: Lecture, blocks: Block[]): string {
  const parts: string[] = []
  if (isBlocked(blocks, 'faculty', l.facultyId, l.period)) parts.push(`${facultyLabel(l.facultyId)} is unavailable`)
  if (isBlocked(blocks, 'venue', l.venueId, l.period)) parts.push(`${venueById(l.venueId).name} is unavailable`)
  return parts.join(' and ') || (l.status === 'onhold' ? 'it was still on hold' : 'a timetable adjustment to cover another class')
}

export function propose(current: Lecture[], existing: Block[], disruption: Disruption): Proposal {
  const added: Block[] = disruption.resources.map(r => ({ ...r, periods: disruption.periods }))
  const blocks = [...existing, ...added]
  const next = new Map(current.map(l => [l.id, l]))

  for (const p of PERIODS) {
    const slot = current.filter(l => l.period === p.id)
    if (!slot.some(l => isBroken(l, blocks))) continue
    solvePeriod(slot, blocks).forEach((s, i) => {
      const l = slot[i]
      if (!s) next.set(l.id, { ...l, status: 'onhold' })
      else {
        const original = s.facultyId === l.originalFacultyId && s.venueId === l.originalVenueId
        const moved = s.facultyId !== l.facultyId || s.venueId !== l.venueId || l.status === 'onhold'
        if (moved) next.set(l.id, { ...l, ...s, status: original ? 'regular' : 'rescheduled' })
      }
    })
  }

  const lectures = current.map(l => next.get(l.id)!)
  const changes: Change[] = []
  current.forEach((before, i) => {
    const after = lectures[i]
    const broken = isBroken(before, blocks)
    const moved = before.facultyId !== after.facultyId || before.venueId !== after.venueId || before.status !== after.status
    if (!broken && !moved) return
    if (before.status === 'onhold' && after.status === 'onhold') return // already reported
    const base = { lectureId: before.id, before, after, cause: causeOf(before, blocks), brokeEarlierFix: before.status === 'rescheduled' }
    const slotName = PERIODS[before.period].label

    if (after.status === 'onhold') {
      const teachers = rejectFaculty(before, lectures, blocks)
      const venues = rejectVenue(before, lectures, blocks)
      const freeTeacher = teachers.some(r => r.why.startsWith('free'))
      const reason = freeTeacher
        ? `No suitable ${before.labType ? 'lab' : 'room'} is free for ${before.cls} at ${slotName}.`
        : `No teacher qualified for ${before.course} is free at ${slotName}.`
      changes.push({ ...base, outcome: 'unresolved', reason, checks: [], rejected: [...teachers, ...venues] })
      return
    }

    const why: string[] = []
    const rejected: Rejection[] = []
    if (after.facultyId !== before.facultyId || before.status === 'onhold') {
      why.push(`${facultyById(after.facultyId).name} is free at ${slotName}, is qualified to teach ${after.course} and has no other lecture in that period.`)
      rejected.push(...rejectFaculty(before, lectures, blocks, after.facultyId))
    }
    if (after.venueId !== before.venueId) {
      const v = venueById(after.venueId)
      why.push(`${v.name} is free at ${slotName}, seats ${v.seats}${after.labType ? ` and is a ${v.labType} lab` : ''}.`)
      rejected.push(...rejectVenue(before, lectures, blocks, after.venueId))
    }
    const checks = ['Faculty conflict check passed', 'Class conflict check passed', 'Room conflict check passed', 'Subject qualification check passed']
    if (after.labType) checks.push('Lab suitability check passed')
    changes.push({ ...base, outcome: 'reassigned', reason: why.join(' '), checks, rejected })
  })

  return { disruption, blocks, lectures, changes, affectedIds: changes.map(c => c.lectureId), violations: validate(lectures, blocks) }
}
