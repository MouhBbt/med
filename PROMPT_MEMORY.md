# Prompt Memory

## Product direction
- Keep the UI professional, clinic-oriented, and structured. Avoid an "AI-generated" look.
- Use larger text across the application for readability.
- The main window title should stay short: `MedCareSO`.
- The sidebar must support open/close collapse.

## Data and backup rules
- SQLite is the default for a one-PC cabinet.
- MariaDB is the preferred mode for multi-PC cabinets.
- Every recovery export should produce three artifacts:
  - JSON with full structured data
  - CSV with one row per record plus doctor/cabinet/PC metadata
  - Markdown with recovery context for future prompts and restores
- Cloud sync should preserve doctor, cabinet, PC, database mode, and table counts.
- The cloud workflow should stay simple:
  - local backup bundle
  - full export bundle
  - automatic cloud save every 24 hours when enabled
  - visible backup folder path inside the UI

## Dates and locale
- Prefer French locale and `dd/mm/yyyy` presentation everywhere possible.
- Date inputs should be configured for `fr-FR`.

## Attachments and scanner workflow
- Doctors may attach radios, scans, and other medical files from USB devices.
- Files should be saved inside the application storage and opened inside the app when possible.
- USB scanner support should use the preferred scanner when configured, otherwise the first detected scanner.
- The settings page should remember:
  - preferred scanner
  - preferred standard printer
  - preferred thermal printer

## SMS
- The current requested test number is `0542893268`.
- SMS should send both:
  - on appointment creation
  - on next-day reminder

## RDV web and QR
- Keep the application offline-first, but allow an optional web RDV portal that can be enabled or disabled.
- The share flow should use a booking link plus QR code.
- The QR should be usable from the cabinet settings and from appointment tickets when relevant.

## Reusable prompt files
- Agenda redesign prompt saved in `AGENDA_RDV_REDESIGN_PROMPT.md`.
- Medical imaging module prompt saved in `MODULE_IMAGERIE_MEDICALE_PROMPT.md`.
- The agenda target is a vertical sticky control panel plus a two-slot 30-minute grid from `07:00` to `20:00`.
- The imaging target is a dedicated module with viewer, history, metadata, and DICOM import workflow.

## Patient and dental UX
- Patient details should surface essential information first in a compact multi-column layout.
- Dentistry dashboards should emphasize clinical workflow, not cabinet revenue.
- Dental cost/unpaid details should stay in the patient record and payment workflow instead of the main dentistry overview.
