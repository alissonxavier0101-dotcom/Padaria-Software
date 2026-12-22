import fs from 'fs';
const content = fs.readFileSync('src/components/modules/Insumos/InsumosList.tsx', 'utf8');
const idx = content.indexOf('name="packageQty"');
if (idx >= 0) {
  console.log(JSON.stringify(content.substring(idx, idx + 300)));
}