# NoClash

NoClash finds the fewest exam dates a university can change so that students stop having two exams on the same day. It works with quizzes, midterms and finals.

Teachers choose exam days without seeing what else their students have. Students find out too late, and the schedule office has to fix it by hand. NoClash gives all three the same calendar, each with their own page.

**Try it:** https://noura-alalawi.github.io/noclash/

Built for Cosmo Hacks 2026, College+ division.

## Who can do what

**Teachers** choose a quiz, midterm or final, and then a day. Green days are free. Red days are booked: at least one of their students already has an exam that day, so NoClash does not let them book it. A booking shows up at once for students, other teachers and the office.

**Students** choose their courses and get one calendar with all their exams. Each exam type has its own colour, and a day with two exams is red. They can select a day to see when to start studying, or add the exams to their phone calendar. They cannot change dates, but NoClash can write a request to the schedule office for them.

**The schedule office** sees every exam and how many students have a clash each day. It can move any exam or swap two exams. It must give a reason, and each teacher gets a message with the old date, the new date and the reason. Students see the reason too. For an old schedule that already has clashes, "Fix the clashes" finds the fewest dates to change.

To see the pages work together, open two windows side by side in the same browser, one as a teacher and one as a student.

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
3. **Block booked days.** Before a booking is saved, NoClash looks for exams that day in any course that shares a student. If it finds one, the booking is refused. The office can still use such a day, after seeing how many students it affects (`src/core/booking.ts`).
4. **Suggest one move.** When a student has two exams on one day, NoClash tries every date for them and picks the one that helps all students most. It skips days when that student already has an exam (`src/core/suggest.ts`).
5. **Search for a full plan.** A beam search tries every allowed move, keeps the 12 best plans, and then tries to add one more move to each. It stops when another move would not help, or would leave more students with a clash (`src/core/optimize.ts`).
6. **Share the schedule.** All pages read one schedule from the browser's local storage, and every open window updates when it changes (`src/store.ts`).

Quizzes, midterms and finals each have their own period, from the first exam of that type to the last. An exam can only move to a day in its own period, so a final never moves into midterms. Sometimes a move that helps many students gives a few others a new clash. NoClash counts a new clash as three normal ones, so it avoids them when it can. It always shows how many students would get one.

Beam search is fast, but it does not always find the best plan. For the finals in the sample schedule, a test checks every possible pair of moves and confirms that the two-move plan is the best one.

## Limits

- There are no accounts and no server yet. The pages share one schedule inside one browser, so a change on one computer does not show on another. Anyone can open any of the three pages.
- Messages to teachers arrive on the teacher page. NoClash does not send real email by itself, but it can open the message in an email app.
- Teachers cannot book a clash, but the office can, and a schedule loaded from files may already have some. "Fix the clashes" does not always reach zero.
- Exams added to a phone calendar do not update if a date changes later.
- NoClash does not know about rooms, exam times, or staff. In "Fix the clashes", choose "Do not move this one" if an exam cannot move.
- The 6-hour limit and the cost of a clash are guesses. They still need to be checked with students.

## Built with

TypeScript, React, Vite, Vitest, and the Archivo and Source Serif 4 typefaces.

## Who made what

**My part:** The problem comes from my own exams. I decided who the app is for and how each page should work: the shared colour calendar, teacher bookings, blocked days, and office changes with a reason. I tried the site myself, found what was confusing, and asked for changes.

**AI's part:** I used Claude (Anthropic) to help develop the idea and to write the code, including the automated tests.
