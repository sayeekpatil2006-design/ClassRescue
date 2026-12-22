import type { Faculty, Venue, Lecture, Period } from './types'

export const PERIODS: Period[] = [
  { id: 0, start: 10, end: 11, label: '10–11' },
  { id: 1, start: 11, end: 12, label: '11–12' },
  { id: 2, start: 12, end: 13, label: '12–1' },
]

export const FACULTY: Faculty[] = [
  { id: 'patil', name: 'Patil', title: 'sir', qualified: ['DSA', 'Maths'] },
  { id: 'joshi', name: 'Joshi', title: 'sir', qualified: ['Maths'] },
  { id: 'deshmukh', name: 'Deshmukh', title: 'sir', qualified: ['DSA', 'DBMS'] },
  { id: 'kulkarni', name: 'Kulkarni', title: 'sir', qualified: ['DBMS'] },
]

export const VENUES: Venue[] = [
  { id: '301', name: 'Room 301', kind: 'room', seats: 70 },
  { id: '302', name: 'Room 302', kind: 'room', seats: 70 },
  { id: '303', name: 'Room 303', kind: 'room', seats: 60 },
  { id: 'lab1', name: 'Lab 1', kind: 'lab', labType: 'computer', seats: 60 },
  { id: 'lab2', name: 'Lab 2', kind: 'lab', labType: 'computer', seats: 60 },
]

export const CLASS_STRENGTH: Record<string, number> = { 'SY-A': 60, 'SY-B': 60 }

const lecture = (id: string, period: number, cls: string, subject: string, course: string, facultyId: string, venueId: string, labType?: 'computer'): Lecture =>
  ({ id, period, cls, subject, course, facultyId, venueId, originalFacultyId: facultyId, originalVenueId: venueId, labType, status: 'regular' })

export const INITIAL_LECTURES: Lecture[] = [
  lecture('L1', 0, 'SY-A', 'DSA', 'DSA', 'patil', '301'),
  lecture('L2', 1, 'SY-A', 'DBMS Lab', 'DBMS', 'kulkarni', 'lab2', 'computer'),
  lecture('L3', 1, 'SY-B', 'DSA', 'DSA', 'patil', '302'),
  lecture('L4', 2, 'SY-B', 'Maths', 'Maths', 'joshi', '302'),
]
