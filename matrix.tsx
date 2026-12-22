import { useState } from 'react'
import { FACULTY, VENUES, PERIODS } from '../engine/data'
import { facultyById, isBlocked, venueById } from '../engine/scheduler'
import type { Block, Lecture, ResourceType } from '../engine/types'

interface Props { lectures: Lecture[]; blocks: Block[]; show?: ResourceType[] }

export function Matrix({ lectures, blocks, show = ['faculty', 'venue'] }: Props) {
  const [sel, setSel] = useState<{ type: ResourceType; id: string; period: number } | null>(null)
  const info = (type: ResourceType, id: string, period: number) => {
    const key = type === 'faculty' ? 'facultyId' : 'venueId'
    const lec = lectures.find(l => l.period === period && l[key] === id && l.status !== 'onhold')
    if (isBlocked(blocks, type, id, period)) return { word: 'Disrupted', style: 'bg-warn/20 border-warn text-warn', detail: 'Marked unavailable by a recorded disruption.' }
    if (lec) return { word: `${lec.cls} ${lec.subject}`, style: 'bg-bad/20 border-bad/70 text-[#FCA5A5]', detail: `Occupied: ${lec.cls} ${lec.subject} with ${facultyById(lec.facultyId).name} in ${venueById(lec.venueId).name}.` }
    return { word: 'Free', style: 'bg-ok/15 border-ok/50 text-ok', detail: 'Available for reassignment.' }
  }
  const groups = show.map(type => ({
    type, title: type === 'faculty' ? 'Faculty' : 'Rooms and labs',
    rows: type === 'faculty' ? FACULTY.map(f => ({ id: f.id, name: f.name, note: f.qualified.join(', ') })) : VENUES.map(v => ({ id: v.id, name: v.name, note: `${v.seats} seats` })),
  }))
  const selected = sel && info(sel.type, sel.id, sel.period)
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-dim">
        {[['bg-ok', 'Available'], ['bg-bad', 'Occupied'], ['bg-warn', 'Disrupted']].map(([c, t]) => <span key={t} className="flex items-center gap-1.5"><i className={`h-2 w-2 ${c}`} />{t}</span>)}
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[480px] space-y-4">
          {groups.map(g => (
            <div key={g.type} className="grid gap-1" style={{ gridTemplateColumns: '120px repeat(3, 1fr)' }}>
              <span className="text-xs font-semibold">{g.title}</span>{PERIODS.map(p => <span key={p.id} className="text-center text-xs text-dim">{p.label}</span>)}
              {g.rows.map(r => [
                <span key={r.id} className="text-[13px] leading-tight">{r.name}<span className="block text-[10px] text-dim">{r.note}</span></span>,
                ...PERIODS.map(p => {
                  const c = info(g.type, r.id, p.id)
                  const on = sel?.type === g.type && sel.id === r.id && sel.period === p.id
                  return <button key={r.id + p.id} onClick={() => setSel({ type: g.type, id: r.id, period: p.id })} aria-label={`${r.name} ${p.label}: ${c.word}`} className={`h-9 truncate rounded-[3px] border px-1 text-[11px] font-medium hover:brightness-125 ${c.style} ${on ? 'ring-2 ring-cyan' : ''}`}>{c.word}</button>
                }),
              ])}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 rounded border border-line bg-bg/60 px-3 py-2 text-xs text-dim" aria-live="polite">
        {sel && selected ? <><b className="text-ink">{sel.type === 'faculty' ? facultyById(sel.id).name : venueById(sel.id).name}, {PERIODS[sel.period].label}.</b> {selected.detail}</> : 'Select a cell to inspect it.'}
      </p>
    </div>
  )
}
