import fs from 'fs';
let content = fs.readFileSync('src/components/modules/Insumos/InsumosList.tsx', 'utf8');

// Replace packageQty rules
content = content.replace(
  /rules=\{\[\s*\{ required: true, type: 'number', min: 0\.001, message: 'Informe uma quantidade de embalagem v[^']+' \}\]/g,
  "rules={[\n          { required: true, message: 'Informe uma quantidade de embalagem válida.' },\n          ({ getFieldValue }) => {\n            const err = validarValorPositivo(getFieldValue('packageQty'), 'quantidade da embalagem');\n            return err ? Promise.reject(new Error(err)) : Promise.resolve();\n          }\n        ]}"
);

// Replace stock rules
content = content.replace(
  /rules=\{\[\s*\{ required: true, type: 'number', min: 0, message: 'Informe um estoque v[^']+' \}\]/g,
  "rules={[\n          { required: true, message: 'Informe um estoque válido.' },\n          ({ getFieldValue }) => {\n            const err = validarValorNaoNegativo(getFieldValue('stock'), 'estoque atual');\n            return err ? Promise.reject(new Error(err)) : Promise.resolve();\n          }\n        ]}"
);

// Replace minStock rules
content = content.replace(
  /rules=\{\[\s*\{ required: true, type: 'number', min: 0, message: 'Informe um estoque m[^']+' \}\]/g,
  "rules={[\n          { required: true, message: 'Informe um estoque mínimo válido.' },\n          ({ getFieldValue }) => {\n            const err = validarValorNaoNegativo(getFieldValue('minStock'), 'estoque mínimo');\n            return err ? Promise.reject(new Error(err)) : Promise.resolve();\n          }\n        ]}"
);

// Replace price rules
content = content.replace(
  /rules=\{\[\s*\{ required: true, type: 'number', min: 0\.01, message: 'Informe um pre[^']+' \}\]/g,
  "rules={[\n          { required: true, message: 'Informe um preço maior que zero.' },\n          ({ getFieldValue }) => {\n            const err = validarValorPositivo(getFieldValue('price'), 'preço');\n            return err ? Promise.reject(new Error(err)) : Promise.resolve();\n          }\n        ]}"
);

fs.writeFileSync('src/components/modules/Insumos/InsumosList.tsx', content);
console.log('Done');