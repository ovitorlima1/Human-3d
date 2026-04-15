# Visualizador 3D - Transplante Capilar

Ferramenta interativa de visualização 3D de cabeça humana voltada para profissionais da área médica no planejamento de transplantes capilares. O modelo permite análise detalhada das zonas de implantação com marcadores anatômicos, controle gestual e múltiplos modos de visualização.

![Preview](artifacts/hair-transplant-3d/public/opengraph.jpg)

---

## Funcionalidades

- **Modelo 3D realista** — cabeça humana em GLB com materiais de pele, olhos, lábios e orelhas
- **Zonas capilares marcadas** — esferas interativas identificando as principais regiões de implantação (frontal, temporal, coroa, occipital, etc.)
- **Painel de informações por zona** — ao clicar em uma zona, exibe descrição clínica
- **Modo Argila (Clay)** — visualização neutra sem textura, útil para análise de volume
- **Wireframe** — exibe a malha poligonal do modelo
- **Vistas rápidas** — Frontal, Posterior, Lateral Esq./Dir., Superior, 3/4
- **Rotação automática** — gira o modelo continuamente para apresentações
- **Controle por gesto de mão** — mova a mão na frente da câmera para girar o modelo em tempo real (via MediaPipe HandLandmarker)
- **Grade de referência** — plano de referência anatômica na base do modelo

---

## Tecnologias

| Camada | Tecnologia |
|--------|-----------|
| Framework | React 19 + TypeScript |
| Build | Vite 7 |
| 3D | Three.js + React Three Fiber + Drei |
| Rastreamento de mão | MediaPipe Tasks Vision (HandLandmarker) |
| Estilo | Tailwind CSS v4 |
| Gerenciador de pacotes | pnpm (monorepo) |

---

## Estrutura do Projeto

```
/
├── artifacts/
│   └── hair-transplant-3d/
│       ├── public/
│       │   └── male_head.glb          # Modelo 3D da cabeça
│       └── src/
│           ├── components/
│           │   └── 3d/
│           │       ├── HumanHead.tsx  # Modelo, materiais, zonas e rotação
│           │       └── Scene.tsx      # Canvas R3F, iluminação, sombras
│           ├── hooks/
│           │   ├── useHandTracking.ts # MediaPipe HandLandmarker + stream
│           │   └── useFaceTracking.ts # Tipo HeadPose compartilhado
│           └── pages/
│               └── HairTransplantViewer.tsx  # UI principal, sidebar, controles
├── pnpm-workspace.yaml
└── package.json
```

---

## Como Rodar Localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) v20 ou superior
- [pnpm](https://pnpm.io/) — `npm install -g pnpm`

### Instalação

```bash
# Clone o repositório
git clone https://github.com/SEU_USUARIO/SEU_REPO.git
cd SEU_REPO

# Instale as dependências
pnpm install

# Inicie o servidor de desenvolvimento
pnpm --filter @workspace/hair-transplant-3d run dev
```

O app ficará disponível em `http://localhost:5173` (ou outra porta indicada pelo Vite).

> **Atenção (macOS / Windows):** o `pnpm-workspace.yaml` contém overrides que excluem binários nativos de plataformas não-Linux (otimização do ambiente Replit). Se o `pnpm install` falhar, remova ou comente as linhas de `overrides` referentes à sua plataforma (ex: `darwin-arm64`, `win32-x64`).

### Build para produção

```bash
pnpm --filter @workspace/hair-transplant-3d run build
```

---

## Controle por Gesto de Mão

1. Clique no toggle **"Controlar com a mão"** na barra lateral
2. Autorize o acesso à câmera no navegador
3. O modelo MediaPipe carrega automaticamente da CDN
4. Mova a mão na frente da câmera:

| Movimento | Efeito |
|-----------|--------|
| Mão para esquerda/direita | Rotação horizontal (Yaw) |
| Mão para cima/baixo | Rotação vertical (Pitch) |
| Inclinar a mão | Inclinação lateral (Roll) |

> O controle por gesto e a rotação automática são mutuamente exclusivos.

---

## Zonas Capilares

| Zona | Descrição |
|------|-----------|
| Frontal | Linha frontal de implantação |
| Temporal Esquerdo / Direito | Região das têmporas |
| Coroa / Vértex | Topo da cabeça |
| Occipital Superior / Inferior | Área doadora posterior |
| Parietal Esquerdo / Direito | Regiões laterais superiores |

---

## Licença

MIT
