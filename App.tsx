import { useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Bell, BookOpen, Bot, CalendarDays, DoorOpen, FlaskConical, History, LayoutDashboard, RotateCcw, Search, Settings, ShieldCheck, Undo2, Users, type LucideIcon } from 'lucide-react'
import { FACULTY, VENUES, PERIODS } from './engine/data'
import { parseDisruption } from './engine/parser'
import { facultyById, isBlocked, propose, validate, venueById } from './engine/scheduler'
import type { Disruption, ParseResult } from './engine/types'
import { describe, useStore, type Store } from './store'
import { Badge, CopyButton, Empty, Logo, Panel, TONES } from './ui/bits'
import { Board, Details, TimetableTable } from './ui/timetable'
import { Matrix } from './ui/matrix'
import { Analysis, Console, Outcome, EXAMPLES } from './ui/rescue'

const NAV = [
  ['command', 'Command Center', LayoutDashboard], ['timetable', 'Today’s Timetable', CalendarDays], ['engine', 'AI Rescue Engine', Bot],
  ['faculty', 'Faculty Availability', Users], ['rooms', 'Labs & Rooms', DoorOpen], ['history', 'Rescue History', History],
  ['notifications', 'Notifications', Bell], ['settings', 'Settings', Settings],
] as const satisfies readonly (readonly [string, string, LucideIcon])[]
type View = (typeof NAV)[number][0]

export default function App() {
  const store = useStore()
  const { lectures, blocks, history, undo } = store.state
  const [view, setView] = useState<View>('command')
  const [input, setInput] = useState('')
  const [pending, setPending] = useState<{ d: Disruption; n: number } | null>(null)
  const [feedback, setFeedback] = useState<ParseResult | null>(null)
  const [asked, setAsked] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [outcomeId, setOutcomeId] = useState<number | null>(null)
  const [flash, setFlash] = useState<string[]>([])
  const [still, setStill] = useState(false)

  const proposal = useMemo(() => pending && propose(lectures, blocks, pending.d), [pending, lectures, blocks])
  const affected = proposal?.affectedIds ?? []
  const allNotices = history.filter(h => !h.undone).flatMap(h => h.notices.map(n => ({ ...n, at: h.at })))
  const unread = Math.max(0, allNotices.length - store.state.seen)
  const onHold = lectures.filter(l => l.status === 'onhold').length
  const outcome = history.find(h => h.id === outcomeId && !h.undone)

  useEffect(() => { if (view === 'notifications') store.markSeen(allNotices.length) }, [view, allNotices.length])

  const scrollTo = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }), 60)

  const submit = (text: string) => {
    setInput(text); setOutcomeId(null)
    let result = parseDisruption(text)
    // A short follow-up such as "after 11" completes the question just asked.
    if (result.kind === 'clarify' && asked) {
      const merged = parseDisruption(`${asked} ${text}`)
      if (merged.kind === 'ok') result = merged
    }
    if (result.kind === 'ok') { setPending(p => ({ d: (result as { disruption: Disruption }).disruption, n: (p?.n ?? 0) + 1 })); setFeedback(null); setAsked(null); scrollTo('analysis') }
    else { setPending(null); setFeedback(result); setAsked(result.kind === 'clarify' ? text : null) }
  }

  const apply = () => {
    if (!proposal) return
    store.apply(proposal)
    setFlash(proposal.affectedIds); setPending(null); setInput('')
    setOutcomeId(-1); scrollTo('outcome')
  }
  // The entry id is assigned in the store; pick up the newest one after an apply.
  useEffect(() => { if (outcomeId === -1 && history[0]) setOutcomeId(history[0].id) }, [history, outcomeId])

  const clearWork = () => { setPending(null); setFeedback(null); setAsked(null); setInput(''); setOutcomeId(null); setFlash([]); setSelected(null) }
  const wrapped: Store = { ...store, undo: () => { store.undo(); clearWork() }, reset: () => { store.reset(); clearWork() } }

  const go = (v: View) => { setView(v); window.scrollTo(0, 0) }
  const resolve = () => { if (view !== 'command' && view !== 'engine') setView('engine'); setTimeout(() => { scrollTo('console'); document.getElementById('disruption-input')?.focus({ preventScroll: true }) }, 30) }

  const tt = { lectures, pending: affected, selected, onSelect: setSelected, flash }
  const chosen = lectures.find(l => l.id === selected)
  const statusLegend = <div className="flex flex-wrap gap-1.5">{(Object.keys(TONES) as (keyof typeof TONES)[]).map(t => <Badge key={t} tone={t} />)}</div>
  const tableTools = <div className="flex gap-2"><button className="btn !py-1" disabled={!undo.length} onClick={wrapped.undo}><Undo2 size={13} />Undo</button><button className="btn !py-1" onClick={wrapped.reset}><RotateCcw size={13} />Reset demo</button></div>

  const rescue = (
    <div className="min-w-0 space-y-4">
      <Console input={input} setInput={setInput} submit={submit} feedback={feedback} count={undo.length} />
      {proposal && pending && <Analysis key={pending.n} proposal={proposal} still={still} onApply={apply} onDismiss={() => { store.dismiss(proposal); setPending(null) }} />}
      <div id="outcome" className="scroll-mt-20">{outcome && <Outcome entry={outcome} store={wrapped} />}</div>
    </div>
  )
  const timetablePanel = (
    <Panel title="Live timetable" aside={tableTools}>
      <TimetableTable {...tt} />
      {chosen && <Details lecture={chosen} onClose={() => setSelected(null)} />}
      <div className="mt-7">{statusLegend}</div>
    </Panel>
  )

  return (
    <div className={`min-h-screen lg:pl-56 ${still ? 'still' : ''}`}>
      <aside className="border-b border-line bg-side lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-56 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2.5 px-4 py-4"><Logo /><div><p className="text-base font-bold leading-none tracking-tight">ClassRescue</p><p className="mt-1 text-[10px] text-dim">Academic emergency response</p></div></div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:pb-0">
          {NAV.map(([id, label, Icon]) => (
            <button key={id} onClick={() => go(id)} aria-current={view === id ? 'page' : undefined} className={`flex items-center gap-2.5 whitespace-nowrap rounded border px-3 py-2 text-[13px] font-medium transition-colors ${view === id ? 'border-cyan/60 bg-cyan/10 text-ink' : 'border-transparent text-dim hover:bg-card hover:text-ink'}`}>
              <Icon size={16} className={view === id ? 'text-cyan' : ''} />{label}
              {id === 'notifications' && unread > 0 && <span className="ml-auto rounded-sm bg-warn px-1.5 text-[10px] font-bold text-bg">{unread}</span>}
            </button>
          ))}
        </nav>
        <p className="mt-auto hidden items-center gap-2 border-t border-line px-4 py-3 text-[10px] font-semibold text-ok lg:flex"><span className="h-2 w-2 animate-pulse rounded-full bg-ok" />ACADEMIC SYSTEM ONLINE</p>
      </aside>

      <Header go={go} unread={unread} notices={allNotices} onHold={onHold} pick={id => { setSelected(id); go('timetable') }} lectures={lectures} />

      <main className="mx-auto max-w-[1400px] space-y-4 p-4 lg:p-5">
        {view === 'command' && <>
          <Hero onResolve={resolve} onSchedule={() => scrollTo('schedule')} busy={!!proposal} />
          <Metrics store={store} pendingCount={pending ? 1 : 0} />
          <div className="grid grid-cols-1 items-start gap-4 2xl:grid-cols-2">
            {rescue}
            <div id="schedule" className="min-w-0 scroll-mt-20 space-y-4">
              {timetablePanel}
              <Panel title="Availability matrix" aside={<button className="chip" onClick={() => go('faculty')}>Open full view</button>}><Matrix lectures={lectures} blocks={blocks} /></Panel>
            </div>
          </div>
        </>}
        {view === 'timetable' && <>
          <h1 className="text-xl font-semibold">Today’s timetable</h1>
          <Panel title="Campus board" aside={statusLegend}><Board {...tt} /></Panel>
          {timetablePanel}
        </>}
        {view === 'engine' && <><h1 className="text-xl font-semibold">AI Rescue Engine</h1>{rescue}{timetablePanel}</>}
        {view === 'faculty' && <><h1 className="text-xl font-semibold">Faculty availability</h1>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            <Panel title="Availability by period"><Matrix lectures={lectures} blocks={blocks} show={['faculty']} /></Panel>
            <Panel title="Teaching load today"><Load rows={FACULTY.map(f => ({ name: f.name, note: `Teaches ${f.qualified.join(', ')}`, used: lectures.filter(l => l.facultyId === f.id && l.status !== 'onhold').length, off: PERIODS.filter(p => isBlocked(blocks, 'faculty', f.id, p.id)).length }))} /></Panel>
          </div></>}
        {view === 'rooms' && <><h1 className="text-xl font-semibold">Labs and rooms</h1>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            <Panel title="Availability by period"><Matrix lectures={lectures} blocks={blocks} show={['venue']} /></Panel>
            <Panel title="Utilisation today"><Load rows={VENUES.map(v => ({ name: v.name, note: v.kind === 'lab' ? `Computer lab, ${v.seats} seats` : `Classroom, ${v.seats} seats`, used: lectures.filter(l => l.venueId === v.id && l.status !== 'onhold').length, off: PERIODS.filter(p => isBlocked(blocks, 'venue', v.id, p.id)).length }))} /></Panel>
          </div>
          <Panel title="Campus board"><Board {...tt} /></Panel></>}
        {view === 'history' && <HistoryView store={wrapped} />}
        {view === 'notifications' && <><h1 className="text-xl font-semibold">Student notifications</h1>
          <Panel title="Generated notices">
            {!allNotices.length && <Empty>No notices yet. Approve a recovery plan and its notice appears here.</Empty>}
            <ul className="space-y-3">{allNotices.map(n => <li key={n.id} className={`flex flex-col gap-2 rounded border p-3 sm:flex-row sm:items-start sm:justify-between ${n.urgent ? 'border-warn/60' : 'border-line'}`}>
              <p className="text-[13px]"><span className="block text-xs text-dim">{n.cls}, generated {n.at}</span>{n.text}</p><CopyButton text={n.text} /></li>)}</ul>
          </Panel></>}
        {view === 'settings' && <SettingsView still={still} setStill={setStill} store={wrapped} />}
      </main>
    </div>
  )
}

function Header({ go, unread, notices, onHold, pick, lectures }: { go: (v: View) => void; unread: number; notices: { id: string; text: string }[]; onHold: number; pick: (id: string) => void; lectures: Store['state']['lectures'] }) {
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState<'bell' | 'me' | null>(null)
  const hits = q.trim() ? lectures.filter(l => `${describe(l)} ${PERIODS[l.period].label}`.toLowerCase().includes(q.trim().toLowerCase())) : []
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur lg:px-5">
      <div className="mr-auto"><p className="text-sm font-semibold">Engineering College Operations</p><p className="text-xs text-dim">{date}, morning shift 10 AM to 1 PM</p></div>
      <span className={`flex items-center gap-2 rounded-sm border px-2.5 py-1 text-[10px] font-bold ${onHold ? 'border-warn text-warn shadow-[0_0_14px_-2px_#F59E0B]' : 'border-ok/70 text-ok shadow-[0_0_14px_-4px_#22C55E]'}`}>
        {onHold ? <><AlertTriangle size={12} />{onHold} LECTURE{onHold > 1 ? 'S' : ''} ON HOLD</> : <><ShieldCheck size={12} />ALL SYSTEMS OPERATIONAL</>}
      </span>
      <div className="relative order-last w-full sm:order-none sm:w-56">
        <label className="flex items-center gap-2 rounded border border-line px-2.5 focus-within:border-cyan"><Search size={14} className="text-dim" />
          <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && hits[0]) { pick(hits[0].id); setQ('') } if (e.key === 'Escape') setQ('') }} placeholder="Search class, faculty, room" aria-label="Search timetable" className="w-full bg-transparent py-1.5 text-[13px] outline-none" />
        </label>
        {q.trim() && <ul className="panel absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto p-1 shadow-xl">
          {hits.map(l => <li key={l.id}><button className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-cyan/10" onClick={() => { pick(l.id); setQ('') }}>{describe(l)}</button></li>)}
          {!hits.length && <li className="px-2 py-1.5 text-xs text-dim">No lecture matches “{q.trim()}”.</li>}
        </ul>}
      </div>
      <div className="relative">
        <button className="btn relative !px-2" aria-label={`Notifications, ${unread} unread`} aria-expanded={menu === 'bell'} onClick={() => setMenu(menu === 'bell' ? null : 'bell')}><Bell size={16} />{unread > 0 && <i className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-warn" />}</button>
        {menu === 'bell' && <div className="panel absolute right-0 top-full z-30 mt-1 w-72 p-2 shadow-xl">
          {notices.slice(0, 3).map(n => <p key={n.id} className="line-clamp-3 border-b border-line px-1 py-1.5 text-xs">{n.text}</p>)}
          {!notices.length && <p className="p-2 text-xs text-dim">No notices yet.</p>}
          <button className="btn mt-2 w-full" onClick={() => { setMenu(null); go('notifications') }}>View all notifications</button>
        </div>}
      </div>
      <div className="relative">
        <button className="flex items-center gap-2" aria-expanded={menu === 'me'} onClick={() => setMenu(menu === 'me' ? null : 'me')}>
          <span className="grid h-8 w-8 place-items-center rounded border border-ai/70 bg-ai/20 text-xs font-bold">TC</span>
          <span className="hidden text-left text-xs xl:block"><b className="block">Timetable Coordinator</b><span className="text-dim">Academic office</span></span>
        </button>
        {menu === 'me' && <div className="panel absolute right-0 top-full z-30 mt-1 w-56 p-2 text-xs shadow-xl">
          <p className="px-1 pb-2 text-dim">Demo profile. Changes are saved in this browser only.</p>
          <button className="btn w-full" onClick={() => { setMenu(null); go('settings') }}>Open settings</button>
        </div>}
      </div>
    </header>
  )
}

function Hero({ onResolve, onSchedule, busy }: { onResolve: () => void; onSchedule: () => void; busy: boolean }) {
  return (
    <section className="panel grid overflow-hidden md:grid-cols-[1fr_320px]">
      <div className="p-5 lg:p-6">
        <h1 className="text-3xl font-bold tracking-tight lg:text-[40px] lg:leading-tight">Academic Command Center</h1>
        <p className="mt-2 max-w-xl text-sm text-dim">Monitor your campus schedule. Detect disruptions. Restore academic operations intelligently.</p>
        <p className="mt-1 text-xs text-cyan">Disruptions Happen. ClassRescue Keeps Learning on Track.</p>
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={onResolve}><Activity size={15} />Resolve a Disruption</button><button className="btn" onClick={onSchedule}><BookOpen size={15} />View Today’s Schedule</button></div>
      </div>
      <div className="relative flex flex-col justify-center gap-3 overflow-hidden border-t border-line bg-bg/50 p-5 md:border-l md:border-t-0">
        <span className="sweep pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-ai/15 to-transparent" />
        <div className="flex h-14 items-center gap-[3px]" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} className="wave flex-1 bg-ai" style={{ height: `${25 + 75 * Math.abs(Math.sin(i * 0.55))}%`, animationDelay: `${-i * 0.07}s`, opacity: .45 + (i % 3) * .2 }} />)}</div>
        <p className="flex items-center gap-2 text-sm font-bold text-cyan"><span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_10px_#00D4FF]" />{busy ? 'PROPOSAL AWAITING APPROVAL' : 'RESCUE ENGINE READY'}</p>
        <p className="text-xs text-dim">Deterministic clash validation on every change.</p>
      </div>
    </section>
  )
}

function Metrics({ store, pendingCount }: { store: Store; pendingCount: number }) {
  const { lectures, blocks, history } = store.state
  const up = (type: 'faculty' | 'venue', ids: string[]) => ids.filter(id => !PERIODS.some(p => isBlocked(blocks, type, id, p.id))).length
  const rooms = VENUES.filter(v => v.kind === 'room').map(v => v.id), labs = VENUES.filter(v => v.kind === 'lab').map(v => v.id)
  const held = lectures.filter(l => l.status === 'onhold').length
  const note = (n: number, total: number, ok: string) => n === total ? ok : `${total - n} disrupted today`
  const items: [string, number, number, string, string][] = [
    ['Total Scheduled Lectures', lectures.length - held, lectures.length, held ? `${held} on hold` : 'All running', '#00D4FF'],
    ['Active Faculty', up('faculty', FACULTY.map(f => f.id)), FACULTY.length, note(up('faculty', FACULTY.map(f => f.id)), FACULTY.length, 'No disruption today'), '#22C55E'],
    ['Available Rooms', up('venue', rooms), rooms.length, note(up('venue', rooms), rooms.length, 'Usable all shift'), '#22C55E'],
    ['Available Labs', up('venue', labs), labs.length, note(up('venue', labs), labs.length, 'Usable all shift'), '#8B5CF6'],
    ['Disruptions Detected', history.filter(h => !h.undone).length + pendingCount, 0, pendingCount ? '1 awaiting approval' : 'Submitted today', '#F59E0B'],
    ['Lectures Successfully Rescued', lectures.filter(l => l.status === 'rescheduled').length, 0, 'Running with cover', '#00D4FF'],
  ]
  const clashes = validate(lectures, blocks).length
  return (
    <section aria-label="Academic overview">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {items.map(([label, value, of, note, color]) => (
          <div key={label} className="panel px-3.5 py-3" style={{ borderTopColor: color }}>
            <p className="text-xs text-dim">{label}</p>
            <p key={value} className="rise mt-1 text-3xl font-semibold tracking-tight">{value}{of > 0 && <span className="text-sm font-normal text-dim"> / {of}</span>}</p>
            {of > 0 ? <div className="mt-1.5 flex gap-1" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className="h-1 flex-1" style={{ background: i < value ? color : '#26385A' }} />)}</div> : <div className="mt-1.5 h-1" />}
            <p className="mt-1.5 text-[11px] text-dim">{note}</p>
          </div>
        ))}
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-xs ${clashes ? 'text-bad' : 'text-ok'}`}><ShieldCheck size={13} />Live validator: {clashes} clash{clashes === 1 ? '' : 'es'} in the current timetable.</p>
    </section>
  )
}

function Load({ rows }: { rows: { name: string; note: string; used: number; off: number }[] }) {
  return (
    <div className="space-y-3">
      {rows.map(r => (
        <div key={r.name}>
          <div className="mb-1 flex justify-between gap-2 text-xs"><span><b>{r.name}</b> <span className="text-dim">{r.note}</span></span><span className="whitespace-nowrap text-dim">{r.used} of 3 periods{r.off ? `, ${r.off} disrupted` : ''}</span></div>
          <div className="flex h-2.5 gap-0.5 bg-bg">{Array.from({ length: 3 }, (_, i) => <i key={i} className={`flex-1 ${i < r.used ? 'bg-cyan' : i >= 3 - r.off ? 'bg-warn' : 'bg-line'}`} />)}</div>
        </div>
      ))}
    </div>
  )
}

function HistoryView({ store }: { store: Store }) {
  const { history, undo } = store.state
  const List = ({ title, items }: { title: string; items: string[] }) => <div><h4 className="text-xs text-dim">{title}</h4>{items.length ? <ul className="text-xs">{items.map((x, i) => <li key={i} className="whitespace-pre-wrap">{x}</li>)}</ul> : <p className="text-xs">None</p>}</div>
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-semibold">Rescue history</h1>
        <div className="flex gap-2"><button className="btn" disabled={!undo.length} onClick={store.undo}><Undo2 size={14} />Undo last change</button><button className="btn" onClick={store.reset}><RotateCcw size={14} />Reset demo</button></div></div>
      {!history.length && <div className="panel"><Empty>No disruptions yet. Submit one from the AI Rescue Engine.</Empty></div>}
      <ol className="space-y-3 border-l border-line pl-5">
        {history.map(h => (
          <li key={h.id} className={`panel relative p-4 ${h.undone ? 'opacity-55' : ''}`}>
            <span className={`absolute -left-[26px] top-5 h-2.5 w-2.5 rounded-full ${h.undone || h.result === 'dismissed' ? 'bg-dim' : h.result === 'applied' || h.result === 'no change' ? 'bg-ok' : 'bg-warn'}`} />
            <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">“{h.text}”</h3><span className="text-xs text-dim">{h.at}, {h.undone ? 'undone' : h.result === 'unresolved' ? 'no valid recovery' : h.result}</span></div>
            <div className="mt-3 grid gap-3 md:grid-cols-3"><List title="Affected lectures" items={h.affected} /><List title="Proposed changes" items={h.proposed} /><List title={h.undone ? 'Applied, then undone' : 'Applied changes'} items={h.applied} /></div>
            <p className="mt-3 text-xs text-ok">Validation: {h.validation}</p>
            {h.notices.map(n => <div key={n.id} className="mt-2 flex flex-col gap-2 rounded border border-line p-2.5 sm:flex-row sm:justify-between"><p className="text-xs">{n.text}</p><CopyButton text={n.text} /></div>)}
          </li>
        ))}
      </ol>
    </>
  )
}

function SettingsView({ still, setStill, store }: { still: boolean; setStill: (b: boolean) => void; store: Store }) {
  return (
    <>
      <h1 className="text-xl font-semibold">Settings</h1>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <Panel title="Demo controls">
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={still} onChange={e => setStill(e.target.checked)} className="accent-cyan" />Turn off animations</label>
          <p className="mt-3 text-xs text-dim">The timetable and history are saved in this browser. Reset returns to the sample day.</p>
          <button className="btn mt-3" onClick={store.reset}><RotateCcw size={14} />Reset demo</button>
        </Panel>
        <Panel title="Rules every change must pass">
          <ul className="list-disc space-y-1 pl-4 text-[13px]">
            <li>No teacher, class or room is booked twice in one period.</li><li>A replacement teacher must be qualified for the subject.</li>
            <li>A lab session can only move to a suitable computer lab.</li><li>The room must seat the class.</li>
            <li>Lectures keep their time slot; only the teacher or room changes.</li><li>Earlier rescues are kept unless a new disruption makes a change necessary.</li>
          </ul>
        </Panel>
        <Panel title="Faculty qualifications"><ul className="space-y-1 text-[13px]">{FACULTY.map(f => <li key={f.id}><b>{facultyById(f.id).name}</b>: {f.qualified.join(', ')}</li>)}</ul></Panel>
        <Panel title="Language understanding" aside={<span className="flex items-center gap-1.5 text-xs text-dim"><FlaskConical size={13} />Rule-based, offline</span>}>
          <p className="text-[13px]">No AI API is connected. A rule-based parser reads faculty names, {VENUES.map(v => venueById(v.id).name).join(', ')}, and hours such as “after 11”, “from 12 to 1”, “before 12” or “today”. If anything is missing or unclear, it asks.</p>
          <ul className="mt-2 list-disc pl-4 text-xs text-dim">{EXAMPLES.map(e => <li key={e}>{e}</li>)}</ul>
        </Panel>
      </div>
    </>
  )
}
