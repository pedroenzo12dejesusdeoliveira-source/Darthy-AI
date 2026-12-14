import { readFile, writeFile } from 'node:fs/promises';

const file = 'android/app/build.gradle';
let gradle = await readFile(file, 'utf8');
if (!gradle.includes('signingConfigs')) {
  gradle = gradle.replace(/android\s*\{/, `android {
    signingConfigs {
        release {
            storeFile file("release-key.jks")
            storePassword System.getenv("DARTHY_KEYSTORE_PASSWORD")
            keyAlias System.getenv("DARTHY_KEY_ALIAS")
            keyPassword System.getenv("DARTHY_KEY_PASSWORD")
        }
    }
`);
}
const buildTypes = gradle.indexOf('buildTypes {');
if (buildTypes < 0) throw new Error('Bloco buildTypes não encontrado no Gradle gerado.');
const releaseBlock = gradle.indexOf('release {', buildTypes);
if (releaseBlock < 0) throw new Error('Bloco buildTypes.release não encontrado no Gradle gerado.');
const insertAt = releaseBlock + 'release {'.length;
if (!gradle.slice(insertAt, insertAt + 100).includes('signingConfig')) {
  gradle = gradle.slice(0, insertAt) + '\n            signingConfig signingConfigs.release' + gradle.slice(insertAt);
}
await writeFile(file, gradle);
console.log('Assinatura de release configurada sem gravar credenciais no código.');
