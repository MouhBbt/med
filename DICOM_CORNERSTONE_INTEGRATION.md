# Intégration DICOM Cornerstone pour MedCare

## Contexte actuel

L'application MedCare actuelle utilise un renderer Electron en HTML/CSS/JavaScript classique.
Elle n'est pas structurée comme une application React complète.

Pour cette raison, la stratégie recommandée est en 2 niveaux :

1. `Maintenant`
   Base intégrée dans MedCare :
   - section `Imagerie` dans la barre latérale
   - choix du patient
   - import local de fichiers ou d'un dossier d'imagerie
   - classement par famille (`IRM`, `Scanner CT`, `Radiographie`, `Échographie`, `Mammographie`)
   - sauvegarde dans le dossier patient

2. `Ensuite`
   Module viewer DICOM avancé avec React + Cornerstone :
   - rendu natif DICOM
   - pile CT scrollable
   - zoom / pan / window-level
   - mesure de base
   - option 3D pour scanner CT

## Packages recommandés

Les sources officielles CornerstoneJS modernes utilisent surtout :

- `@cornerstonejs/core`
- `@cornerstonejs/tools`
- `@cornerstonejs/dicom-image-loader`
- `dicom-parser`

Note importante :
- `cornerstone-wado-image-loader` est désormais marqué comme déprécié côté officiel
- si vous voulez rester moderne et maintenable, il vaut mieux partir sur `@cornerstonejs/dicom-image-loader`

## Architecture recommandée

### Partie Electron / main

Créer un dossier :

```text
src/main/handlers/imaging-handler.js
```

Responsabilités :
- choisir un dossier DICOM
- lister les fichiers `.dcm`
- stocker le chemin local des examens
- retourner les chemins au renderer

### Partie renderer existante

Créer un dossier :

```text
src/renderer/js/modules/medical-imaging.js
```

Responsabilités :
- choisir le patient
- importer les examens
- afficher la liste des examens
- ouvrir les examens images/PDF
- préparer le pont vers un viewer React

### Partie React viewer isolée

Créer un sous-module dédié :

```text
src/imaging-react/
  components/
    DicomViewer.jsx
    DicomToolbar.jsx
    DicomSeriesStrip.jsx
    StackViewport.jsx
  hooks/
    useCornerstoneViewport.js
    useDicomStack.js
  services/
    dicomLoader.js
  index.jsx
```

Idée :
- garder React uniquement pour le viewer
- laisser le reste de MedCare tel quel
- monter le viewer React dans une zone dédiée ou une fenêtre dédiée Electron

## Exemple Electron : choisir un dossier local DICOM

### Main process

```js
import { ipcMain, dialog, BrowserWindow } from 'electron';
import fs from 'fs/promises';
import path from 'path';

async function collectDicomFiles(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(folderPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectDicomFiles(fullPath));
      continue;
    }
    if (entry.isFile() && /\.(dcm|dicom)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

ipcMain.handle('imagerie:pick-folder', async () => {
  const win = BrowserWindow.getAllWindows()[0];
  const result = await dialog.showOpenDialog(win, {
    properties: ['openDirectory']
  });

  if (result.canceled || !result.filePaths?.length) {
    return { success: true, files: [] };
  }

  const folderPath = result.filePaths[0];
  const files = await collectDicomFiles(folderPath);
  return { success: true, folderPath, files };
});
```

### Preload

```js
contextBridge.exposeInMainWorld('api', {
  imagerie: {
    pickFolder: () => ipcRenderer.invoke('imagerie:pick-folder')
  }
});
```

## Exemple React : affichage d'une image DICOM simple

```jsx
import React, { useEffect, useRef } from 'react';
import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';
import { init as initDicomLoader } from '@cornerstonejs/dicom-image-loader';

export default function DicomViewer({ imageId }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !imageId) return;

    let enabledElement;

    async function setup() {
      initDicomLoader();

      cornerstone.init();
      cornerstoneTools.init();

      enabledElement = await cornerstone.enableElement({
        element,
        viewportId: 'dicom-viewport',
        type: 'stack'
      });

      const image = await cornerstone.imageLoader.loadAndCacheImage(imageId);
      const viewport = enabledElement.viewport;
      viewport.renderImageObject(image);
    }

    setup();

    return () => {
      if (enabledElement) {
        cornerstone.disableElement(element);
      }
    };
  }, [imageId]);

  return <div ref={elementRef} style={{ width: '100%', height: '100%' }} />;
}
```

## Exemple React : pile CT scrollable

```jsx
import React, { useEffect, useRef } from 'react';
import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';

export default function CtStackViewer({ imageIds = [] }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !imageIds.length) return;

    let enabledElement;

    async function setupStack() {
      cornerstone.init();
      cornerstoneTools.init();

      enabledElement = await cornerstone.enableElement({
        element,
        viewportId: 'ct-stack',
        type: 'stack'
      });

      const viewport = enabledElement.viewport;
      await viewport.setStack(imageIds, 0);
      viewport.render();
    }

    setupStack();

    return () => {
      if (enabledElement) {
        cornerstone.disableElement(element);
      }
    };
  }, [imageIds]);

  const goToSlice = async (delta) => {
    const enabledElement = cornerstone.getEnabledElement(elementRef.current);
    const viewport = enabledElement?.viewport;
    if (!viewport) return;

    const currentIndex = viewport.getCurrentImageIdIndex?.() || 0;
    const nextIndex = Math.max(0, Math.min(imageIds.length - 1, currentIndex + delta));
    await viewport.setStack(imageIds, nextIndex);
    viewport.render();
  };

  const onWheel = (event) => {
    event.preventDefault();
    goToSlice(event.deltaY > 0 ? 1 : -1);
  };

  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateRows: '1fr auto', gap: 12 }}>
      <div ref={elementRef} onWheel={onWheel} style={{ width: '100%', minHeight: 480 }} />
      <div style={{ display: 'flex', gap: 12 }}>
        <button onClick={() => goToSlice(-1)}>Slice précédent</button>
        <button onClick={() => goToSlice(1)}>Slice suivant</button>
      </div>
    </div>
  );
}
```

## Outils viewer à activer

Pour le viewer avancé, prévoir :

- zoom
- pan
- window / level
- longueur simple
- stack scroll

Exemple d'idée :

```js
import { ZoomTool, PanTool, WindowLevelTool, LengthTool, StackScrollTool } from '@cornerstonejs/tools';
```

## Intégration React dans un projet Electron existant

### Option recommandée

Créer une page viewer dédiée :

```text
src/renderer/imaging-viewer.html
src/imaging-react/index.jsx
```

Puis :
- charger cette page dans une zone dédiée
- ou ouvrir une fenêtre Electron secondaire

### Pourquoi cette option

- ne casse pas le renderer historique MedCare
- isole Cornerstone et React
- facilite la maintenance
- prépare mieux un futur viewer 3D

## Support 3D CT

La 3D n'est pas la première étape.

Ordre conseillé :

1. import dossier DICOM
2. affichage 2D image unique
3. pile CT scrollable
4. outils zoom/pan/window-level
5. mesures
6. seulement après : reconstruction 3D

## Plan de travail conseillé

1. stabiliser la section `Imagerie` déjà ajoutée dans MedCare
2. créer `imaging-handler.js` dédié si vous voulez isoler la logique du `file-handler`
3. ajouter un viewer React séparé
4. connecter ce viewer aux examens importés
5. activer mesures et scroll pile CT

## Sources officielles utiles

- CornerstoneJS docs : https://www.cornerstonejs.org/
- Core : https://www.cornerstonejs.org/docs/api/core/
- Tools : https://www.cornerstonejs.org/docs/api/tools/
- DICOM Image Loader : https://www.cornerstonejs.org/docs/api/dicomimageloader/
- Dépréciation `cornerstone-wado-image-loader` : https://github.com/cornerstonejs/cornerstoneWADOImageLoader
