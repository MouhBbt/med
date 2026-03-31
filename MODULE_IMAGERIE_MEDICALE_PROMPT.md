# Prompt Engineering - Medical Imaging Module

Application: MedCare (`Electron + Node.js + SQLite/MariaDB`)  
Target tools: GitHub Copilot / Cursor / ChatGPT / Claude  
Version: `1.0`

Reference visual: provide `imagerie_design_reference.png` with this prompt.

---

## Context

Add a complete medical imaging module to the MedCare app.

Managed exam families:

- IRM
- Scanner CT
- Radiographie
- Échographie
- Mammographie

The app does not control the machines directly.
It must allow:

1. Creating and sending an imaging exam request for a patient
2. Importing results from PC or USB: DICOM, PDF, image files
3. Viewing medical images with zoom, rotation, measurements, annotations
4. Storing results in the patient record using database + local files
5. Writing or attaching a radiology report
6. Sharing with a specialist

## 1. Layout - 4 areas

```text
┌──────────────────────────────────────────────────────────────────────────┐
│  TOP BAR (navy #1E3A5F) - Title + buttons                               │
├──────────────────────────────────────────────────────────────────────────┤
│  PATIENT BAR - Avatar + name + stats                                    │
├──────────────┬────────────────────────────────────┬─────────────────────┤
│  LEFT        │  VIEWER (dark #0F172A)             │  RIGHT              │
│  230px       │  flex:1                            │  230px              │
└──────────────┴────────────────────────────────────┴─────────────────────┘
```

## 2. Top bar

- Title: `🩻 Imagerie Médicale — MedCare`
- Subtitle: `Visualisation IRM · Scanner CT · Radiographie · Échographie · Mammographie`
- Buttons:
  - `[+ Nouvelle demande]` white background, text `#1E3A5F`
  - `[📤 Importer DICOM]` background `#2563EB`, text white

## 3. Patient bar

- Circle avatar with initials, for example `BF`
- Full name + birth date + IPP + referring doctor
- Stats separated by `|`
- Example stats: total exams, IRM, Scanner CT, Radio

## 4. Left panel - navigation and history

### [A] Exam type

Visual radio buttons with icon + label + subtitle + counter badge:

- `🧠 IRM` — `Imagerie par résonance`
- `🔬 Scanner CT` — `Tomodensitométrie`
- `🩻 Radiographie` — `Rayons X`
- `🔊 Échographie` — `Ultrasons`
- `📡 Mammographie` — `Sénologie`

On click:

- filter history
- switch the central viewer

### [B] Exam history

Vertical timeline.
Each item contains:

- exam date
- exam type, for example `IRM Cérébrale`
- center or laboratory

Color dots:

- IRM: `#7C3AED`
- CT: `#D97706`
- Radio: `#16A34A`
- Écho: `#2563EB`
- Mammo: `#DB2777`

Click item: load the exam in the central viewer.

## 5. Central viewer

Background: `#0F172A`

### [A] Viewer toolbar

Toolbar background: `#1E293B`

Views:

- `[Axial] [Sagittal] [Coronal] [3D]`

Zoom:

- `[🔍−] [100%] [🔍+] [⊡ Fit]`

Tools:

- `[↺ Rotation] [📏 Mesure] [✏ Annoter] [🔆 W/L]`

Actions:

- `[● Enreg.]` in red

Right side:

- text like `Coupe X / Y`

### [B] Image display area

- Dark background
- Centered image
- DICOM overlays in `monospace`, color `#94A3B8`
- Top-left: patient, date, machine type
- Top-right: sequence and parameters
- Bottom-left: orientation
- Bottom-right: window / level
- Red annotations for abnormal areas
- Yellow measurement line `#FCD34D`
- Mouse wheel zoom: `25%` to `400%`
- Pan by drag
- Rotation via toolbar button or double click

### [C] Series bar

Bottom bar background: `#1E293B`

- `52x52` thumbnails per series
- IRM examples: `T1`, `T2`, `FLAIR`, `DWI`, `T1+Gadolinium`
- CT examples: `Sans injection`, `Artériel`, `Veineux`, `Tardif`
- Active series: blue border `#2563EB`
- `+` button for importing another series

Slice navigation:

- Mouse wheel when navigation tool is active
- bottom slider or arrow keys
- live indicator like `Coupe 12 / 48`

## 6. Right panel - metadata and actions

### [A] Exam information

Key/value table with:

- type
- date
- machine
- center
- radiologist
- urgency badge
- number of slices
- format

### [B] Anomaly block

If anomaly exists:

- light red background `#FEF2F2`
- red border
- title `⚠ Anomalie détectée`
- editable radiology report text

### [C] Actions

- `[⬇ Télécharger DICOM]`
- `[📋 Créer compte-rendu]`
- `[📤 Partager spécialiste]`

### [D] DICOM info

Gray box, `monospace`, with:

- `StudyUID`
- `Modality`
- `SliceThickness`
- `PixelSpacing`
- `KVP`

## 7. Database requirements

Table `imagerie` in SQLite / MariaDB:

```text
id, patient_id, doctor_id, type_examen, date_examen,
centre_imagerie, radiologue, machine, urgence,
fichier_path, fichier_dicom_path, compte_rendu,
anomalie_detectee, anomalie_description,
created_at, updated_at
```

File storage:

- local folder: `/medcare-data/patients/{patient_id}/imagerie/`
- DICOM series: `.dcm`
- reports: `.pdf`
- exported images: `.jpg` / `.png`

Electron IPC:

```js
ipcMain.handle('imagerie:get-by-patient', async (e, patientId) => {...})
ipcMain.handle('imagerie:import-dicom', async (e, options) => {...})
ipcMain.handle('imagerie:save', async (e, data) => {...})
ipcMain.handle('imagerie:open-file-dialog', async () => {...})
```

## 8. DICOM and file import

Accepted formats:

- `.dcm`
- `.pdf`
- `.jpg`
- `.png`
- `.tiff`
- `.zip`

Electron dialog:

```js
const result = await dialog.showOpenDialog({
  filters: [
    { name: 'DICOM', extensions: ['dcm'] },
    { name: 'Documents', extensions: ['pdf', 'jpg', 'png', 'tiff'] },
    { name: 'Archives', extensions: ['zip'] }
  ],
  properties: ['openFile', 'multiSelections']
});
```

Recommended libraries:

- `dicom-parser`
- `cornerstone-core`
- `cornerstone-wado-image-loader`

Example integration:

```js
import cornerstone from 'cornerstone-core';
import cornerstoneWADOImageLoader from 'cornerstone-wado-image-loader';

cornerstoneWADOImageLoader.external.cornerstone = cornerstone;
const element = document.getElementById('dicom-viewer');
cornerstone.enable(element);
const imageId = cornerstoneWADOImageLoader.wadouri.fileManager.add(file);
const image = await cornerstone.loadImage(imageId);
cornerstone.displayImage(element, image);

const viewport = cornerstone.getViewport(element);
viewport.scale += 0.25;
cornerstone.setViewport(element, viewport);

viewport.voi.windowWidth = 350;
viewport.voi.windowCenter = 40;
```

## 9. Exam request modal

Fields:

- patient autocomplete
- exam type
- anatomical region
- urgency
- imaging center
- clinical indication
- contrast injection checkbox
- requested date

Must generate a printable imaging prescription PDF.

## 10. Colors and typography

- Viewer background: `#0F172A`
- Tool bar: `#1E293B`
- Top bar: `#1E3A5F`
- Page background: `#F3F4F6`
- Panels: `#FFFFFF`
- Primary text: `#111827`
- Secondary text: `#6B7280`
- Borders: `#E5E7EB`
- Anomaly background: `#FEF2F2`
- Anomaly border: `#FECACA`
- Font: `'Segoe UI', 'Inter', sans-serif`
- DICOM overlay font: `monospace`

Type colors:

- IRM: `#7C3AED`
- Scanner CT: `#D97706`
- Radiographie: `#16A34A`
- Échographie: `#2563EB`
- Mammographie: `#DB2777`

## 11. Files to create or modify

- `imagerie.html`
- `imagerie.css`
- `imagerie-controller.js`
- `imagerie-db.js`
- `imagerie-dicom.js`
- `main.js` for the IPC handlers

Do not modify:

- `cloud-sync.js`
- `cloud-sync-handler.js`
- `agenda.html`

---

Generated for the MedCare project - Medical Imaging Module  
Date: `2026-03-17`  
Bot: `@MedCareSo_bot`
