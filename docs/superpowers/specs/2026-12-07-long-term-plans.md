# Long-term Plans Design

## Confirmed behavior

- A plan has an inclusive start date and end date. A new plan defaults both dates to the day selected in Today Plan.
- The plan appears in Today Plan and the Home summary on every date from start through end, including dates in later months.
- Completion belongs to the single plan record, so checking it on any day marks it complete on every day in its range.
- The end date cannot be earlier than the start date.
- The optional time of day remains separate from the date range.

## Data compatibility

- Retain the existing `date` field as the plan's start date for existing code and backup compatibility.
- Add optional `startDate` and `endDate` fields. New plans write both; old plans without either field remain single-day plans at `date`.
- Date-range lookup uses inclusive ISO local-date string comparisons. Existing IndexedDB schema and backup structure need no version migration.
- Editing any occurrence of a long-term plan loads and preserves its full range.

## Interface

- Plan forms show required start and end date fields, separate from the optional time-of-day field.
- The plan list shows the date range for context. Home shows the range for a plan that spans dates outside today.
- All plan categories continue to use the same shared Plan record; linked modules and completion remain synchronized.

## Out of scope

- Time-of-day intervals, recurring rules, reminders, duration estimates, and separate project boards.
