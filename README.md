# 🍳 Chique's Swiet Mofo

A personal recipe website built with **Next.js** to store, organize, and share my mom’s recipes.

The goal of this project is to digitize family recipes and make them easy to browse and search through. Visitors browse; the owner logs in to add recipes directly to the website.

---

## ✨ Features

- 📖 Browse a list of recipes
- 🔍 Search through recipes
- 🔐 Secure login for the owner
- ➕ Upload new recipes, with photos
- 📱 Responsive design for mobile and desktop

_This is the goal. What actually exists today is listed under Built, below._

---

## 🧠 Project Goal

This project aims to preserve family recipes by turning them into a searchable online cookbook. Instead of keeping recipes scattered across notebooks or papers, everything will live in one simple and accessible website.

---

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents`), React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui
- **Backend:** Supabase — Postgres with row-level security, Auth, Storage for photos
- **Hosting:** Vercel

---

## ✅ Built

- Browsing recipes, and a recipe page with its ingredients, method and photos
- Login, and an admin area behind it
- Creating a recipe through a four-step wizard with a live preview, including a cover photo and a
  photo per step — cropped to a square in the browser and uploaded as webp
- Managing recipes: publish, unpublish, delete, and preview a draft before it goes live
- Automatic cleanup of uploaded photos that no recipe references

## 📂 Planned Features

- **Editing an existing recipe.** The wizard was placed and shaped to be reused for it; the write
  path already branches on an id. Until then, recipes created before photos existed cannot gain one.
- **Linking the recipe grid.** Cards on `/recipes` do not link to the recipe page yet.
- **Recipe tags.** `/admin/tags` is a placeholder with no schema behind it yet.
- **Search filters.** There is no search of any kind yet.
- **Admin on a phone.** The admin area is desktop-only — see
  [docs/known-issues.md](docs/known-issues.md) #6.

---

## 🚀 Running it locally

```bash
git clone https://github.com/C0deBunny/cooking-website.git
cd cooking-website
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

`.env.local` is required: without it every Supabase client throws at import time and the app will
not boot. Both values come from the Supabase project's API settings.

There is no local database — `npm run dev` talks to the hosted Supabase project, including its
storage bucket. Contributor rules, commands and traps live in [CLAUDE.md](CLAUDE.md); the reasoning
behind them lives in [docs/](docs/).
