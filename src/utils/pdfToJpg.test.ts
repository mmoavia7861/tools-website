import {test} from 'node:test';import assert from 'node:assert/strict';import {imageName,scaleForDpi,baseName} from './pdfToJpg';
test('names images by page',()=>{assert.equal(imageName('My Report.pdf',3,'jpg'),'My-Report-page-3.jpg');assert.equal(imageName('a.pdf',1,'png'),'a-page-1.png')});
test('dpi scale',()=>{assert.equal(scaleForDpi(72),1);assert.ok(Math.abs(scaleForDpi(300)-300/72)<1e-9);assert.throws(()=>scaleForDpi(100))});
test('base name fallback',()=>{assert.equal(baseName('.pdf'),'document')});
