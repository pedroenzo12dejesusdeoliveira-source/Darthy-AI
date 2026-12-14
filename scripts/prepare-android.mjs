import { readFile, writeFile } from 'node:fs/promises';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = await readFile(manifestPath, 'utf8');
const permissions = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_FINE_LOCATION',
];
for (const permission of permissions) {
  if (manifest.includes(`android:name="${permission}"`)) continue;
  const applicationTag = manifest.indexOf('<application');
  if (applicationTag < 0) throw new Error('Tag <application> não encontrada no AndroidManifest.xml.');
  manifest = manifest.slice(0, applicationTag) + `    <uses-permission android:name="${permission}" />\n` + manifest.slice(applicationTag);
}
await writeFile(manifestPath, manifest);

const gradle = await readFile('android/app/build.gradle', 'utf8');
if (/abiFilters/.test(gradle)) throw new Error('abiFilters restringe arquiteturas; remova a restrição para gerar o APK universal.');
console.log('Permissões configuradas; nenhuma ABI foi excluída pelo projeto.');
