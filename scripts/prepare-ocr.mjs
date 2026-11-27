// Reproducible, same-origin public OCR runtime. No network or receipt data.
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {mkdir,copyFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const dest=join(process.cwd(),'public/ocr/v7');
await mkdir(dest,{recursive:true});
const tesseract=dirname(require.resolve('tesseract.js/package.json'));
const core=dirname(createRequire(join(tesseract,'package.json')).resolve('tesseract.js-core/package.json'));
await copyFile(join(tesseract,'dist/worker.min.js'),join(dest,'worker.min.js'));
await copyFile(join(tesseract,'dist/tesseract.min.js'),join(dest,'client.min.js'));
for(const variant of ['lstm','simd-lstm','relaxedsimd-lstm']){
 for(const ext of ['wasm.js','wasm'])await copyFile(join(core,`tesseract-core-${variant}.${ext}`),join(dest,`tesseract-core-${variant}.${ext}`));
}
for(const language of ['eng','mya']){
 const root=dirname(require.resolve(`@tesseract.js-data/${language}/package.json`));
 await copyFile(join(root,'4.0.0_best_int',`${language}.traineddata.gz`),join(dest,`${language}.traineddata.gz`));
}
const sharp=createRequire(require.resolve('next/package.json'))('sharp');
for(const size of [192,512])await sharp(join(process.cwd(),'public/icons/icon.svg')).resize(size,size).png().toFile(join(process.cwd(),`public/icons/icon-${size}.png`));
console.log('Same-origin English/Myanmar OCR assets prepared.');
