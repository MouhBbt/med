# Prompt Engineering - Redesign Agenda RDV Medical

Application: MedCare  
Target files: `agenda.html` / `agenda.js`  
Target tools: GitHub Copilot / Cursor / ChatGPT / Claude  
Version: `2.0`

Reference visual: provide `agenda_design_reference.png` with this prompt.

---

## Main prompt

You are an expert in professional medical UI design.
Redesign the `Agenda RDV` section of the MedCare app using the specifications below.
Respect the layout of the attached reference image exactly.

## 1. General structure - one vertical column

The page is split into two vertically stacked parts:

```text
┌─────────────────────────────────────┐
│  TOP PART - Control panel           │  ← sticky, white background
├─────────────────────────────────────┤
│  BOTTOM PART - Agenda grid          │  ← scrollable
└─────────────────────────────────────┘
```

## 2. Top part - control panel

### [1] Title

- `🗓 Agenda RDV` - `font-size: 16px`, `font-weight: 600`
- Subtitle: `Organisation professionnelle du cabinet` - `11px`, gray

### [2] Button `+ Nouveau rendez-vous`

- Background: `#2563EB`
- Text: white
- Border radius: `8px`
- Width: `100%`
- Padding: `9px 14px`

### [3] Views

- Label `VUES` in uppercase `10px` gray above the buttons
- Buttons: `[Jour] [Semaine] [Mois]`
- `display: flex`, `gap: 6px`
- Active: background `#2563EB`, text white
- Inactive: white background, gray border

### [4] Categories

- Label `CATÉGORIES` uppercase
- Button `+ Ajouter` with dashed green style
- Colored badges in flex-wrap
- Each badge contains a colored dot + text + `✕`

Colors:

- Consultation: background `#EFF6FF`, text `#1D4ED8`, dot `#2563EB`
- Rééducation: background `#F0FDF4`, text `#15803D`, dot `#16A34A`
- Contrôle: background `#FFF7ED`, text `#C2410C`, dot `#EA580C`
- Kinésithérapie: background `#F5F3FF`, text `#6D28D9`, dot `#7C3AED`
- Ergothérapie: background `#FDF2F8`, text `#BE185D`, dot `#DB2777`

Panel style:

- `background: #ffffff`
- `border-bottom: 1px solid #E5E7EB`
- `padding: 14px 18px`
- `position: sticky; top: 0; z-index: 10`

## 3. Bottom part - agenda grid

Use an HTML table with 3 columns:

```text
┌──────────┬──────────────────────┬──────────────────────┐
│  HEURE   │     CRÉNEAU 1        │     CRÉNEAU 2        │
├──────────┼──────────────────────┼──────────────────────┤
│  08:00   │  [carte RDV bleue]   │  [cellule vide]      │
│  (vide)  │  [carte RDV verte]   │  [carte RDV orange]  │
│  09:00   │  [cellule vide]      │  [cellule vide]      │
│  (vide)  │  [carte RDV violette]│  [cellule vide]      │
│  10:00   │  [carte RDV rose]    │  [carte RDV bleue]   │
└──────────┴──────────────────────┴──────────────────────┘
```

Important rules:

- Each row = `30 minutes`
- `:00` rows: white background, hour visible
- `:30` rows: slightly gray background `#FAFAFA`, empty hour column
- Row height: `40px`
- Two appointments may coexist on one row: `Créneau 1` + `Créneau 2`
- If only one appointment: it may take full width using `colspan=2`, or remain in slot 1
- Empty cell hover: background `#EFF6FF`, cursor pointer, opens create-RDV modal

Hour column:

- Width: `62px`
- Background: `#F9FAFB`
- Right aligned
- `font-size: 11px`
- Color: `#9CA3AF`
- `font-weight: 600`
- Right border `1px solid #E5E7EB`

Headers:

- `Heure | Créneau 1 | Créneau 2`
- Sticky, white background, bottom border
- `font-size: 11px`
- Color `#6B7280`
- `font-weight: 600`

Time range:

- `07:00` to `20:00`
- `30-minute` slots
- `26 rows`

## 4. Appointment card

HTML:

```html
<div class="rdv-card [couleur-classe]">
  <div class="name">Nom Patient</div>
  <div class="time">HH:MM · Catégorie</div>
</div>
```

Shared style:

- `border-radius: 5px`
- `padding: 4px 7px`
- `height: 100%`
- `overflow: hidden`
- `border-left: 3px solid [main color]`

Category classes:

```css
.c-blue   { background:#EFF6FF; color:#1D4ED8; border-left:3px solid #2563EB }
.c-green  { background:#F0FDF4; color:#15803D; border-left:3px solid #16A34A }
.c-orange { background:#FFF7ED; color:#C2410C; border-left:3px solid #EA580C }
.c-violet { background:#F5F3FF; color:#6D28D9; border-left:3px solid #7C3AED }
.c-pink   { background:#FDF2F8; color:#BE185D; border-left:3px solid #DB2777 }
```

Text styles:

- `.name`: `font-size:11px`, `font-weight:600`, ellipsis
- `.time`: `font-size:10px`, `opacity:0.7`, `margin-top:1px`

## 5. Global colors and typography

- Font: `'Segoe UI', 'Inter', sans-serif`
- Page background: `#F3F4F6`
- Panel background: `#FFFFFF`
- Primary text: `#1F2937`
- Muted text: `#6B7280` / `#9CA3AF`
- Borders: `#E5E7EB`
- Blue primary: `#2563EB`
- Border radius:
  - components: `8px`
  - RDV cards: `5px`
  - category badges: `12px`

## 6. View behaviors

- Day view: one-day column, title `Lundi 17 Mars 2026`, navigation arrows
- Week view: 7 columns, current day highlighted with `#EFF6FF`
- Month view: 7-column calendar with miniature appointments

## 7. Interactive behaviors

- Click empty cell: open `Nouveau RDV` modal with prefilled time
- Click appointment card: open detail/edit modal
- Click `✕` on category: delete category with confirmation
- Click `+ Ajouter`: show inline input for new category
- Toggle `Jour / Semaine / Mois`: rebuild grid dynamically

## 8. Files to modify

- `agenda.html`
- `agenda.css`
- `agenda-controller.js`

Do not modify:

- `cloud-sync.js`
- `cloud-sync-handler.js`
- `main.js`

## 9. Data integration

Appointments come from the `appointments` table in SQLite / MariaDB:

```text
id, patient_id, doctor_id, date, heure_debut, heure_fin, categorie, notes
```

Load through Electron IPC or REST:

```js
ipcRenderer.invoke('get-appointments', { date: '2026-03-17' })
```

Group appointments by `30-minute` slices to fill the grid.
Maximum `2 appointments` per slice.
If `3+ appointments`, display `+N autres` in the second slot.

---

Generated for the MedCare project - Agenda RDV  
Date: `2026-03-17`  
Bot: `@MedCareSo_bot`
