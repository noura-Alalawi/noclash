# NoClash

NoClash finds the fewest exam dates a university can change so that students stop having two exams on the same day. It works with quizzes, midterms and finals.

Students can see their own clash, but not how many others have it. Teachers can see their own exam, but not what else their students have that day. The schedule office can see every exam, but it is hard to see what the schedule looks like for each student. NoClash shows all three the same schedule, each from their own side.

Built for Cosmo Hacks 2026, College+ division.

## Who it is for

- **Students** choose their courses and see their exams in order. If two are on one day, NoClash shows how many other students have the same problem, finds the best date to ask for, and writes a request they can copy or open in email. They can also add their exams to their own calendar. NoClash remembers their courses in the browser.
- **Teachers** choose their exam and see how many of their students are busy on each day. They get a suggested date and a message too.
- **The schedule office** sees every clash and gets a plan with the fewest changes. When it changes a date, the student and teacher pages change with it.

## What the schedule office can do

- Plans quizzes, midterms and finals one at a time.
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
course,type,date,study_hours,prep_days
Databases,Final,2027-05-26,12,4
```

The type must be Quiz, Midterm or Final.

Enrollments. Use made-up student numbers, not names:

```
student_id,course
S1,Databases
```

## How it works

1. **Group students.** Students who take the same courses have the same exams, so each group is scored once (`src/core/model.ts`).
2. **Score the schedule.** Two exams on one day is a clash. NoClash also spreads the study hours over the days before each exam. Anything above 6 hours in one day is overload. One clash counts the same as 8 hours of overload (`src/core/score.ts`).
3. **Suggest one move.** For a student or teacher, NoClash tries every date for the exam and picks the one that helps all students most. For a student, it skips days when that student already has an exam (`src/core/suggest.ts`).
4. **Search for a full plan.** A beam search tries every allowed move, keeps the 12 best plans, and then tries to add one more move to each. It stops when another move would not help, or would leave more students with a clash (`src/core/optimize.ts`).

Quizzes, midterms and finals each have their own period, from the first exam of that type to the last. An exam can only move to a day in its own period, so a final never moves into midterms. Sometimes a move that helps many students gives a few others a new clash. NoClash counts a new clash as three normal ones, so it avoids them when it can. It always shows how many students would get one.

Beam search is fast, but it does not always find the best plan. For the finals in the sample schedule, a test checks every possible pair of moves and confirms that the two-move plan is the best one.

## Limits

- There are no accounts yet. All three pages run in one browser, so a change made on one computer does not show on another. Requests are written for you, but you send them yourself. Exams added to a calendar do not update if a date changes later.
- NoClash does not know about rooms, exam times, or staff. Lock an exam if it cannot move for one of these reasons.
- The 6-hour limit and the cost of a clash are guesses. They still need to be checked with students.

## Built with

TypeScript, React, Vite, Vitest, and the Archivo and Source Serif 4 typefaces.

## Use of AI

Claude (Anthropic) was used to develop the idea and to write the first version of the code, tests, and this README.
