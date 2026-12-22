# Configuração de Favicon - Padaria da Rô

## Arquivos necessários na pasta `public/`:

1. **favicon.svg** ✅ Criado (vetor escalável)
2. **favicon-32x32.png** - Gerar a partir do SVG (32x32px)
3. **apple-touch-icon.png** - Gerar a partir do SVG (180x180px)

## Como gerar os PNGs:

### Opção 1: Online (rápido)
- Acesse: https://realfavicongenerator.net/
- Faça upload do `public/favicon.svg`
- Baixe o pacote e coloque os arquivos em `public/`

### Opção 2: Command Line (se tiver Node.js)
```bash
npm install -g @svgmoji/cli
# ou use ImageMagick
magick public/favicon.svg -resize 32x32 public/favicon-32x32.png
magick public/favicon.svg -resize 180x180 public/apple-touch-icon.png
```

### Opção 3: VS Code Extension
- Instale "SVG Viewer" ou "Image Preview"
- Clique com botão direito no SVG > "Export as PNG"

## Cores da marca:
- Primária: `#c86d2d` (laranja terroso)
- Background do SVG: `#c86d2d`
- Ícone: branco (`white`)

## Verificação:
Após gerar, teste em:
- Chrome DevTools > Application > Manifest
- aba do navegador mostra o ícone
- "Adicionar à tela inicial" no mobile mostra apple-touch-icon