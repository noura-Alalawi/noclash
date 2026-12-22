# NoClash

NoClash finds the fewest assessment dates a university department can move so that students stop facing two assessments on the same day.

Each instructor sets dates without seeing what their students have in other courses. NoClash compares the assessment calendar with course enrollments, counts the students who are affected, and suggests specific moves.

Built for Cosmo Hacks 2026, College+ division.

## What it does

- Shows how many students have two assessments on each day.
- Suggests the best dates to move for one change, two changes, and so on up to five.
- Lets you move an assessment by hand, showing how many students would clash on each possible day.
- Lets you lock dates that cannot change, or stop assessments from moving earlier than planned.
- Reads your own schedule from two CSV files. They stay in the browser and are never uploaded.

The schedule shown at first is invented and deliberately crowded. Its numbers are not results from a real department.

## Run it

Needs Node.js 22 or later.

```
npm install
npm run dev
npm test
```

## How it works

1. **Group students.** Students taking the same courses have the same schedule, so they are scored once and multiplied by the size of the group (`src/core/model.ts`).
2. **Score a schedule.** A same-day clash costs as much as 8 hours of overload. Study hours are spread evenly over the days before each assessment, and anything above 4 hours in a day counts as overload (`src/core/score.ts`).
3. **Search for moves.** A beam search tries every allowed move, keeps the 12 best partial plans, and extends them one move at a time (`src/core/optimize.ts`).

An assessment can only move to a day its course meets, at most 7 days from its original date. A plan is rejected if it gives any student more clashes than they had before.

Beam search is fast but does not guarantee the best plan. On the sample data, a test checks every possible pair of moves and confirms that the two-move plan is the best one.

## Limits

- The 4-hour capacity and the cost of a clash are assumptions that still need checking with students.
- NoClash does not know whether a topic has been taught yet, so by default it can suggest an earlier date. Choose "Only move assessments later" to prevent that.

## Built with

TypeScript, React, Vite, Vitest, and the Archivo typeface.

## Use of AI

Claude (Anthropic) was used to develop the idea and to write the first version of the code, tests, and this README.
