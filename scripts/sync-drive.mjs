import fs from 'fs';
import path from 'path';

function slugify(name) {
  return name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function syncFolder(folderId, outputDir, category = 'Other') {
  if (!folderId) {
    console.log(`Skipping: No Folder ID set for ${outputDir}`);
    return;
  }

  console.log(`Checking Google Drive Folder: ${folderId}...`);

  try {
    const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType,webViewLink)&key=${process.env.GOOGLE_API_KEY || ''}`;
    const response = await fetch(url);

    if (!response.ok) {
      console.log(`Drive API returned ${response.status}. Skipping ${outputDir} without crashing.`);
      if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
      return;
    }

    const data = await response.json();
    const files = data.files || [];

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    for (const file of files) {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const fileName = `${slugify(file.name)}.md`;
      const filePath = path.join(outputDir, fileName);

      if (!fs.existsSync(filePath)) {
        const shareUrl = file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
        const today = new Date().toISOString().split('T')[0];

        const content = `---
title: "${cleanTitle}"
description: "Resource pulled from synced directory folder."
category: "${category}"
fileUrl: "${shareUrl}"
publishDate: "${today}"
driveSynced: true
driveFileId: "${file.id}"
---

This resource is synced and accessible via your shared Google Drive folder link.
`;
        fs.writeFileSync(filePath, content);
        console.log(`Created website card for: ${file.name}`);
      }
    }
  } catch (error) {
    console.error(`Error syncing folder:`, error);
  }
}

async function main() {
  await syncFolder(process.env.DRIVE_BOOKS_FOLDER_ID, 'src/content/books', 'Guide');
  await syncFolder(process.env.DRIVE_RESOURCES_FOLDER_ID, 'src/content/resources', 'Other');
}

main();
