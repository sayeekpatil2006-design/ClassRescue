import { useEffect, useState } from 'react'
import { INITIAL_LECTURES, PERIODS } from './engine/data'
import { facultyById, venueById } from './engine/scheduler'
import { noticeFor } from './engine/notice'
import type { Block, Lecture, Proposal } from './engine/types'

export interface Notice { id: string; cls: string; text: string; urgent: boolean }
export interface Entry {
  id: number; at: string; text: string
  result: 'applied' | 'partial' | 'unresolved' | 'no change' | 'dismissed'
  undone?: boolean
  affected: string[]; proposed: string[]; applied: string[]; validation: string
  notices: Notice[]
}
export interface AppState {
  lectures: Lecture[]; blocks: Block[]; history: Entry[]
  undo: { lectures: Lecture[]; blocks: Block[]; entryId: number }[]
  seen: number
}

const KEY = 'classrescue.v1'
const fresh = (): AppState => ({ lectures: INITIAL_LECTURES, blocks: [], history: [], undo: [], seen: 0 })

function load(): AppState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (s && Array.isArray(s.lectures) && Array.isArray(s.blocks) && Array.isArray(s.history) && Array.isArray(s.undo)) return s
  } catch { /* storage blocked or corrupt: start from sample data */ }
  return fresh()
}

export const describe = (l: Lecture) => `${PERIODS[l.period].label}  ${l.cls} ${l.subject}: ${facultyById(l.facultyId).name}, ${venueById(l.venueId).name}`

function entryFor(p: Proposal, result: Entry['result']): Entry {
  const id = Date.now()
  return {
    id, result, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), text: p.disruption.text,
    affected: p.changes.map(c => describe(c.before)),
    proposed: p.changes.map(c => c.outcome === 'unresolved' ? `${c.before.cls} ${c.before.subject}: no valid recovery. ${c.reason}` : describe(c.after)),
    applied: result === 'dismissed' ? [] : p.changes.filter(c => c.outcome === 'reassigned').map(c => describe(c.after)),
    validation: p.violations.length ? p.violations.join('; ') : 'No faculty, class or room clash in the resulting timetable.',
    notices: result === 'dismissed' ? [] : p.changes.map(c => ({ id: `${id}-${c.lectureId}`, cls: c.before.cls, text: noticeFor(c), urgent: c.outcome === 'unresolved' })),
  }
}

export function useStore() {
  const [state, setState] = useState<AppState>(load)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* demo still works in memory */ } }, [state])

  return {
    state,
    apply(p: Proposal) {
      if (p.violations.length) return
      const unresolved = p.changes.filter(c => c.outcome === 'unresolved').length
      const result = !p.changes.length ? 'no change' : !unresolved ? 'applied' : unresolved === p.changes.length ? 'unresolved' : 'partial'
      const entry = entryFor(p, result)
      setState(s => ({ ...s, lectures: p.lectures, blocks: p.blocks, history: [entry, ...s.history], undo: [...s.undo, { lectures: s.lectures, blocks: s.blocks, entryId: entry.id }] }))
    },
    dismiss(p: Proposal) { setState(s => ({ ...s, history: [entryFor(p, 'dismissed'), ...s.history] })) },
    undo() {
      setState(s => {
        const last = s.undo[s.undo.length - 1]
        if (!last) return s
        return { ...s, lectures: last.lectures, blocks: last.blocks, undo: s.undo.slice(0, -1), history: s.history.map(h => h.id === last.entryId ? { ...h, undone: true } : h) }
      })
    },
    reset() { setState(fresh()) },
    markSeen(n: number) { setState(s => s.seen === n ? s : { ...s, seen: n }) },
  }
}
export type Store = ReturnType<typeof useStore>
