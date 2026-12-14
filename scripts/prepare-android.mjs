import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest;

try {
  manifest = await readFile(manifestPath, "utf8");
} catch {
  throw new Error("AndroidManifest.xml não encontrado. Execute 'npx cap add android' antes deste script.");
}

const permissions = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.RECORD_AUDIO",
  "android.permission.ACCESS_COARSE_LOCATION",
  "android.permission.ACCESS_FINE_LOCATION"
];

for (const permission of permissions) {
  const declaration = `    <uses-permission android:name="${permission}" />`;
  if (!manifest.includes(`android:name="${permission}"`)) {
    const applicationTag = manifest.indexOf("<application");
    if (applicationTag < 0) throw new Error("Tag <application> não encontrada no AndroidManifest.xml.");
    manifest = manifest.slice(0, applicationTag) + declaration + "\n" + manifest.slice(applicationTag);
  }
}

await writeFile(manifestPath, manifest);

// Do not set abiFilters: Gradle packages all ABIs supplied by native dependencies.
const appGradlePath = "android/app/build.gradle";
const appGradle = await readFile(appGradlePath, "utf8");
if (/abiFilters/.test(appGradle)) {
  throw new Error("abiFilters encontrado no Gradle. Remova a restrição para gerar o APK universal.");
}

console.log("Permissões de rede/voz/localização configuradas; sem restrição de ABI para gerar APK Android universal.");
