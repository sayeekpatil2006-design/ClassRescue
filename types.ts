export interface Period { id: number; start: number; end: number; label: string }
export interface Faculty { id: string; name: string; title: string; qualified: string[] }
export interface Venue { id: string; name: string; kind: 'room' | 'lab'; labType?: 'computer'; seats: number }
export type Status = 'regular' | 'rescheduled' | 'onhold'
export interface Lecture {
  id: string; period: number; cls: string; subject: string; course: string
  facultyId: string; venueId: string; originalFacultyId: string; originalVenueId: string
  labType?: 'computer'; status: Status
}
export type ResourceType = 'faculty' | 'venue'
export interface Resource { type: ResourceType; id: string }
export interface Block extends Resource { periods: number[] }
export interface Disruption { text: string; resources: Resource[]; periods: number[] }

export type ParseResult =
  | { kind: 'ok'; disruption: Disruption }
  | { kind: 'clarify'; question: string; options: { label: string; text: string }[] }
  | { kind: 'info'; message: string }

export interface Rejection { name: string; why: string }
export interface Change {
  lectureId: string
  outcome: 'reassigned' | 'unresolved'
  before: Lecture
  after: Lecture
  reason: string
  checks: string[]
  rejected: Rejection[]
  cause: string
  brokeEarlierFix: boolean
}
export interface Proposal {
  disruption: Disruption
  blocks: Block[]
  lectures: Lecture[]
  affectedIds: string[]
  changes: Change[]
  violations: string[]
}
