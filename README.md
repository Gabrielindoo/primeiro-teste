# Mapa Interno da Empresa

Sistema web interno de localização corporativa para funcionários encontrarem rapidamente setores, casas e andares da empresa.

## Tecnologias

- React 19
- Vite 6
- Tailwind CSS 4
- Lucide React
- React Router DOM

## Como executar

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173` no navegador.

## Estrutura

```
src/
├── components/
│   ├── Header.jsx
│   ├── SearchBar.jsx
│   ├── SectionTitle.jsx
│   ├── LocationCard.jsx
│   ├── ComplexMap.jsx
│   └── Footer.jsx
├── data/
│   └── locations.js
├── pages/
│   └── Home.jsx
├── App.jsx
├── main.jsx
└── index.css
```

## Próximos passos

Os cartões de localização já estão preparados para navegação futura. Ao clicar em um cartão, o `handleLocationClick` em `Home.jsx` pode ser conectado a rotas como `/local/:id` para exibir plantas de andar, layout de salas e instruções de deslocamento.
