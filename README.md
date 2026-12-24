# The Jewish Intellectual Atlas

An interactive historical atlas of Jewish intellectual history. It maps **6,156 Torah scholars**, **79 centers of learning**, teacher–student chains, and **5,269 commentary links** across **2,000 years**.

It opens as a short scroll-driven story and leads into one interactive map:

- **Story** (`/`): five beats that follow 55 migrations of learning
- **Atlas** (`/?view=atlas`): select a scholar, a place or a book, and the map shows teachers and students, migrations, or commentaries

Search works in English and Hebrew. Names can be shown in either language. Everything selected is kept in the query string, so any view can be linked to; the pathname is always `/`.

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
npm run qa:atlas    # typecheck, build, then every unit and browser check (needs Google Chrome)
```
