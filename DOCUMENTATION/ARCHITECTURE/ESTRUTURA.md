## Estrutura do repositório

```
mutirao/
├── index.html                      # Shell HTML, SVG sprite, scripts
├── src/
│   ├── css/
│   │   ├── app.css                 # @import (ordem = cascata)
│   │   ├── tokens/design-tokens.css # Temas claro (padrão) e escuro
│   │   ├── base/{reset,animations}.css
│   │   ├── layout/{shell,responsive-fix,mobile-lock}.css
│   │   ├── components/{ui,overlays,pickbar}.css
│   │   ├── map/{chrome,markers,layers}.css
│   │   ├── features/fase1.css
│   │   └── vendor.css              # Leaflet (carregado no index)
│   └── js/
│       ├── modules/
│       │   ├── main.js             # boot ES module
│       │   ├── createApp.js
│       │   ├── install/{runtime,dom,constants}.js
│       │   ├── ui/{help,toast}.js
│       │   └── lib/{dom,constants}.js
│       ├── core/{util,constants,toast}.js   # namespace Mutirao (scripts clássicos)
│       ├── services/{geocode,gps,share}.js
│       ├── views/*.js              # registro de telas
│       ├── data/{bairros,vizinhos,seed,riscos,env}.js
│       ├── app.js                  # legado (aponta para modules/)
│       └── STRUCTURE.md
├── scripts/inject-env.mjs
├── DOCUMENTATION/                  # ver índice abaixo
├── DOCUMENTACAO_INFRAESTRUTURA.md
├── package.json
├── vercel.json
└── .env.example
