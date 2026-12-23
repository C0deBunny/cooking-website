# 🍳 Chique's Swiet Mofo

A personal recipe website built with **Next.js** to store, organize, and share my mom’s recipes.

The goal is to preserve family recipes by turning them into a searchable online cookbook. Instead of
keeping them scattered across notebooks and papers, everything lives on one simple website. Visitors
browse; the owner logs in to add and edit recipes.

---

## ✨ What it does

**For visitors**

- 📖 Browse the recipes as handwritten recipe cards, in a site styled like a scrapbook album
- 🔍 Search by title and description, and filter by difficulty, total time and tags. A filtered list
  is a normal link you can share
- 🍲 Recipe pages with ingredients, a step-by-step method, and photos
- 🌿 Vegetarian and vegan recipes marked on their cards
- 🃏 The five most-viewed recipes of the last 30 days on the home page
- 💬 Shared links show a scrapbook picture: the portrait for the home page, the most visited dishes for the recipe list, and the photo, time, servings and difficulty for a recipe
- 📱 Works on phones, tablets and desktop, in light and dark mode

**For the owner, behind a login**

- ➕ Create and edit recipes in a four-step wizard with a preview
- 🖼️ Add a cover photo and a photo per step, cropped to a square in the browser and stored as webp
- 💾 A half-written new recipe is saved in the browser and restored after a refresh
- 🗂️ Publish, unpublish, preview and delete recipes
- 🏷️ Create, rename and delete tags
- 🔗 Renaming a published recipe keeps its old links working
- 🧹 Uploaded photos that no recipe uses are cleaned up automatically

---

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents`), React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui
- **Backend:** Supabase — Postgres with row-level security, Auth, Storage for photos
- **Hosting:** Vercel

---

## 📂 Ideas

Nothing here is planned in detail or promised yet.

- **Backups** of the recipes and their photos, with a tested way to restore them
- **Cook mode:** keep the screen on, and tick off ingredients and steps
- **Servings scaler** that recalculates the ingredient amounts
- **Better sharing:** recipe data for search engines, and a sitemap
- **The story behind a recipe:** a notes field in the wizard, shown on the recipe page
- **Search by ingredient**
- **Automatic checks** on GitHub: lint, typecheck and a first set of tests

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

> ⚠️ **There is no local database.** `npm run dev` talks to the hosted Supabase project, including
> its storage bucket, so a change made while developing is a change to the live site. `npm run seed`
> deletes every recipe in it.

Before committing, run `npm run lint`, `npm run typecheck` and `npm run format`.

---

## 📚 Documentation

- [CLAUDE.md](CLAUDE.md) — the rules, commands and traps to know before changing anything
- [docs/database-workflow.md](docs/database-workflow.md) — changing and inspecting the database
- [docs/permission-model.md](docs/permission-model.md) — who can read and write what
- [docs/image-storage.md](docs/image-storage.md) — how photos are uploaded, stored and removed
- [docs/rendering-and-caching.md](docs/rendering-and-caching.md) — caching and `Suspense`
- [docs/toolchain.md](docs/toolchain.md) — tooling problems that look like bugs in the code
- [docs/known-issues.md](docs/known-issues.md) — known issues and how each was resolved
- [docs/plans/](docs/plans/) — the plan, decisions and progress log behind each feature
