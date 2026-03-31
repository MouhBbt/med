# Claude Handoff

## Product direction

This medical app must look professional, structured, and clinic-ready. Avoid generic "AI generated" layouts. Prefer clear grids, calm medical colors, strong spacing, readable typography, and practical workflows for doctors and assistants.

## Non-negotiable UX rules

- Use `dd/mm/yyyy` display everywhere possible.
- Keep text readable and larger than default.
- Preserve a professional medical visual language.
- Make front-end updates appear immediately after save when possible.
- Keep assistant workflows visible and simple.

## Core workflows to preserve

- Patients:
  - patient details should refresh immediately after editing
  - no postal code field in the main patient form
- RDV:
  - thermal ticket printing must stay available
  - ticket should show a human-friendly weekday/date format
- Payments:
  - doctor payment requests must appear as unpaid / not received until collected
- Cloud recovery:
  - backup bundle should include JSON, CSV, and Markdown
- Attachments:
  - scanner/radio files imported from USB should remain viewable inside the app

## SMS expectations

- New RDV SMS on creation
- Reminder SMS for tomorrow's RDV
- Better Algerian phone normalization
- Cabinet fallback number: `0542893268`

## Design priorities by section

- Agenda: professional grid layout
- Dentisterie: clean dental workspace, clear plan and treatment tables
- Rééducation: clinical dashboard feel, not colorful toy cards
- Salle d'attente: strong queue readability for assistant and doctor
- Navbar: keep collapsible behavior

## Useful future prompt

```text
Read CLAUDE_HANDOFF.md, SMS_SETUP_GUIDE.md, and PROMPT_MEMORY.md first. Then inspect the current codebase and continue the app in the same professional direction, preserving dd/mm/yyyy formatting, thermal RDV tickets, pending payment visibility, cloud recovery bundles, and immediate patient-detail refresh after edits.
```
