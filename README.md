# NoClash

NoClash finds the fewest exam dates a university can change so that students stop having two final exams on the same day.

It is made for the person who builds the finals schedule. That person can see every exam, but it is hard to see what the schedule looks like for each student. NoClash compares the exam dates with the courses students take, counts the students with a clash, and suggests which exams to move.

Built for Cosmo Hacks 2026, College+ division.

## What it does

- Shows how many students have two exams on each day.
- Suggests the best dates to change, from one change up to five.
- Lets you move an exam yourself and shows how many students would still have a clash.
- Lets you lock an exam that cannot move.
- Can move exams only to later dates, so no one loses study time before an exam.
- Can refuse any plan that gives a student a clash they did not have before.
- Reads your own schedule from two CSV files. They stay in the browser and are never uploaded.

The schedule you see first is invented. Its numbers are not results from a real university.

## Run it

Needs Node.js 22.12 or later.

```
npm install
npm run dev
npm test
```

## Use your own schedule

You need two CSV files.

Exams:

```
course,title,date,study_hours,prep_days
Databases,Final,2027-05-26,12,4
```

Enrollments. Use made-up student numbers, not names:

```
student_id,course
S1,Databases
```

## How it works

1. **Group students.** Students who take the same courses have the same exams, so each group is scored once (`src/core/model.ts`).
2. **Score the schedule.** Two exams on one day is a clash. NoClash also spreads the study hours over the days before each exam. Anything above 6 hours in one day is overload. One clash counts the same as 8 hours of overload (`src/core/score.ts`).
3. **Search for changes.** A beam search tries every allowed move, keeps the 12 best plans, and then tries to add one more move to each (`src/core/optimize.ts`).

An exam can move to any day in the exam period. Sometimes a move that helps many students gives a few others a new clash. NoClash counts a new clash as three normal ones, so it avoids them when it can. It always shows how many students would get one.

Beam search is fast, but it does not always find the best plan. For the sample schedule, a test checks every possible pair of moves and confirms that the two-move plan is the best one.

## Limits

- NoClash does not know about rooms, exam times, or staff. Lock an exam if it cannot move for one of these reasons.
- The 6-hour limit and the cost of a clash are guesses. They still need to be checked with students.

## Built with

TypeScript, React, Vite, Vitest, and the Archivo typeface.

## Use of AI

Claude (Anthropic) was used to develop the idea and to write the first version of the code, tests, and this README.
