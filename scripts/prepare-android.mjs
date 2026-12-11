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
    manifest = manifest.slice(0, applicationTag) + declaration + "\n" + manifest.slice(applicationTag);
  }
}

if (!manifest.includes('android:name="android.hardware.camera.any"')) {
  const applicationTag = manifest.indexOf("<application");
  manifest = manifest.slice(0, applicationTag) + '    <uses-feature android:name="android.hardware.camera.any" android:required="false" />\n' + manifest.slice(applicationTag);
}

await writeFile(manifestPath, manifest);

const variablesPath = "android/variables.gradle";
let variables = await readFile(variablesPath, "utf8");
variables = variables.replace("compileSdkVersion = 37", "compileSdkVersion = 36");
variables = variables.replace("targetSdkVersion = 37", "targetSdkVersion = 36");
if (!variables.includes("compileSdkVersion = 36") || !variables.includes("targetSdkVersion = 36")) {
  throw new Error("Não foi possível ajustar compileSdk e targetSdk para API 36.");
}
await writeFile(variablesPath, variables);

const appGradlePath = "android/app/build.gradle";
let appGradle = await readFile(appGradlePath, "utf8");
const compatibilityRule = `
// Keep AndroidX Core compatible with compileSdk 36.
configurations.configureEach {
    resolutionStrategy.force 'androidx.core:core:1.17.0', 'androidx.core:core-ktx:1.17.0'
}
`;
if (!appGradle.includes("androidx.core:core:1.17.0")) {
  appGradle += compatibilityRule;
}

// Target the Galaxy A06 with a 64-bit ARM package.
if (!appGradle.includes("abiFilters")) {
  const defaultConfig = appGradle.match(/defaultConfig\s*\{/);
  if (!defaultConfig) throw new Error("Bloco defaultConfig não encontrado no app/build.gradle.");
  appGradle = appGradle.replace(defaultConfig[0], defaultConfig[0] + "\n        ndk { abiFilters 'arm64-v8a' }");
}
await writeFile(appGradlePath, appGradle);

// The dependency can be pulled by capacitor-android itself, so pin it globally.
const rootGradlePath = "android/build.gradle";
let rootGradle = await readFile(rootGradlePath, "utf8");
if (!rootGradle.includes("Keep AndroidX Core compatible with compileSdk 36 in every Android module")) {
  rootGradle += "\n\n// Keep AndroidX Core compatible with compileSdk 36 in every Android module.\nallprojects {\n    configurations.configureEach {\n        resolutionStrategy.force 'androidx.core:core:1.17.0', 'androidx.core:core-ktx:1.17.0'\n    }\n}\n";
  await writeFile(rootGradlePath, rootGradle);
}

console.log("Permissões Android e compileSdk API 36 / AndroidX Core 1.17.0 configurados em todos os módulos.");
