# ClassRescue – AI Academic Emergency Response System

*Disruptions Happen. ClassRescue Keeps Learning on Track.*

## Run
    npm install
    npm run dev      # development server
    npm test         # parser and scheduler tests
    npm run build    # dist/index.html, one file that opens offline

## How it works
- `src/engine/parser.ts`: rule-based language parser. No AI API is used or required. It asks when a message is incomplete.
- `src/engine/scheduler.ts`: exhaustive per-period search, then an independent `validate()` clash check.
- `src/engine/notice.ts`: student notices.
- `src/engine/data.ts`: sample faculty, rooms and timetable (edit here).

## Assumptions (not in the original brief)
- Qualifications: Patil DSA and Maths; Joshi Maths; Deshmukh DSA and DBMS; Kulkarni DBMS.
- Lab 1 and Lab 2 are both computer labs. Rooms 301/302 seat 70, 303 and labs 60; each class has 60 students.
- Lectures keep their time slot; only teacher or room changes.

## Three-minute demo
1. "Patil sir is on leave after 11" – Deshmukh covers SY-B DSA. Approve, copy the notice.
2. "Kulkarni sir is unavailable after 11" – second disruption; SY-A DBMS Lab has no valid cover.
3. Reset, then "Room 302 is unavailable after 11" followed by "Room 301 is unavailable after 11" – the earlier fix is repaired.
4. "Patil sir is on leave" – the app asks for the hours.
