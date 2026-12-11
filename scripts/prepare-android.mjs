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
  "android.permission.CAMERA",
  "android.permission.ACCESS_COARSE_LOCATION",
  "android.permission.ACCESS_FINE_LOCATION"
];

for (const permission of permissions) {
  const declaration = `    <uses-permission android:name="${permission}" />`;
  if (!manifest.includes(`android:name="${permission}"`)) {
    const applicationTag = manifest.indexOf("<application");
    if (applicationTag < 0) throw new Error("Tag <application> não encontrada no AndroidManifest.xml.");
    manifest = manifest.slice(0, applicationTag) + declaration + "\\n" + manifest.slice(applicationTag);
  }
}

if (!manifest.includes('android:name="android.hardware.camera.any"')) {
  const applicationTag = manifest.indexOf("<application");
  manifest = manifest.slice(0, applicationTag) + '    <uses-feature android:name="android.hardware.camera.any" android:required="false" />\\n' + manifest.slice(applicationTag);
}

await writeFile(manifestPath, manifest);

// Capacitor 9 requires Android API 37 and a minimum Android SDK of 26.
const variablesPath = "android/variables.gradle";
let variables = await readFile(variablesPath, "utf8");
variables = variables.replace(/minSdkVersion\\s*=\\s*\\d+/, "minSdkVersion = 26");
variables = variables.replace(/compileSdkVersion\\s*=\\s*\\d+/, "compileSdkVersion = 37");
variables = variables.replace(/targetSdkVersion\\s*=\\s*\\d+/, "targetSdkVersion = 37");
if (!variables.includes("minSdkVersion = 26") || !variables.includes("compileSdkVersion = 37") || !variables.includes("targetSdkVersion = 37")) {
  throw new Error("Não foi possível configurar minSdk 26, compileSdk 37 e targetSdk 37.");
}
await writeFile(variablesPath, variables);

// The Galaxy A06 uses a 64-bit ARM ABI. Restrict native libraries to arm64-v8a.
const appGradlePath = "android/app/build.gradle";
let appGradle = await readFile(appGradlePath, "utf8");
if (!appGradle.includes("abiFilters")) {
  const defaultConfig = appGradle.match(/defaultConfig\\s*\\{/);
  if (!defaultConfig) throw new Error("Bloco defaultConfig não encontrado no app/build.gradle.");
  appGradle = appGradle.replace(defaultConfig[0], defaultConfig[0] + "\\n        ndk { abiFilters 'arm64-v8a' }");
}
await writeFile(appGradlePath, appGradle);

console.log("Permissões de rede/câmera configuradas; Android API 37, minSdk 26 e ABI arm64-v8a.");
