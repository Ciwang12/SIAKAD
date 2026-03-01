const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const InspectModule = require('docxtemplater/js/inspect-module');

const templatePath = path.join(__dirname, 'template_raport.docx');
const content = fs.readFileSync(templatePath, 'binary');
const zip = new PizZip(content);

const iModule = new InspectModule();
const doc = new Docxtemplater(zip, {
  modules: [iModule],
});

const tags = iModule.getAllTags();
console.log('Placeholders found in template:');
console.log(JSON.stringify(tags, null, 2));
