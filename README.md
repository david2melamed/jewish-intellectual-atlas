# The Jewish Intellectual Atlas

An interactive historical atlas of Jewish intellectual history. It maps **6,156 Torah scholars**, **79 centers of learning**, teacher–student chains, and **5,269 commentary links** across **2,000 years**.

The Dark Slate Journal interface lets you explore three linked views:

- **Centers** — places of learning and the migrations that connected them
- **Scholars** — lives, locations, and chains of transmission
- **Commentaries** — works and the commentary network around them

A timeline, search, and bilingual English/Hebrew names sit on a D3 map drawn from Natural Earth 50m geography.

## Tech stack

- [Vite](https://vite.dev/)
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [D3](https://d3js.org/) with Natural Earth 50m
- Self-hosted `.woff2` fonts in `public/fonts/`

Verified datasets live in `public/data/`.

## Data sources

- [Sefaria](https://www.sefaria.org/)
- [Wikidata](https://www.wikidata.org/)
- [Wikipedia](https://www.wikipedia.org/) (CC BY-SA)
- [Natural Earth](https://www.naturalearthdata.com/)

## Local development

```bash
npm install && npm run dev
```

Then open the URL printed by Vite (typically `http://localhost:5173`).

Other scripts:

```bash
npm run typecheck   # TypeScript check
npm run build       # typecheck + production build
npm run preview     # preview the production build
```
