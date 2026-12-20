/**
 * Replaces every recipe in the live database with the test recipes in `scripts/seed-data.json`.
 *
 *   npm run seed               does it
 *   npm run seed -- --dry-run  validates, signs in, prepares the photos, and reports what would be
 *                              deleted — writes nothing
 *
 * **Destructive, and against production** — there is no other database. Every recipe, with its
 * ingredients, steps and photos, is deleted. It exists because the site has no real content yet;
 * once it does, this script must not be run again.
 *
 * It writes the way the wizard does, so the test data is shaped exactly like real data:
 *
 *  - signed in as the owner with the publishable key, so RLS judges it like the browser — no
 *    service-role key (CLAUDE.md, Environment);
 *  - every recipe goes through `save_recipe()`, the only write path;
 *  - photos are cropped square, capped at 1200px, encoded as webp at quality 0.82 and stored at a
 *    path from `buildImagePath()` — the same pipeline as `recipe-wizard/upload.ts`.
 *
 * The order of the phases decides which way a failure falls, the same rule `deleteRecipe` follows:
 * everything that can fail without consequence (validation, sign-in, downloads, uploads) runs
 * before anything is deleted, and old files are removed only after their rows are gone. A failure
 * costs orphaned files at worst — which the sweep collects — and never a recipe pointing at a photo
 * that no longer exists. Rerunning the script after a failure resets everything again.
 *
 * Credentials come from `.credentials.local`, as for `scripts/dev-login.mjs`. **Never print them.**
 * The Supabase URL and key come from `.env.local` via `node --env-file`.
 */

// import lib
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
// ⚠ Not in package.json, deliberately: it is Next's own optional dependency. Declaring it as a
// devDependency rewrites the lockfile to flag sharp's platform binaries `dev`, and an
// `npm ci --omit=dev` install then ships Next without them. If a Next upgrade ever drops it, this
// import fails loudly — that is the time to revisit.
import sharp from "sharp";
import { buildImagePath, IMAGE_BUCKET, IMAGE_PATH_PATTERN } from "../lib/supabase/storage.ts";
import { slugify } from "../lib/utils.ts";

const ROOT = new URL("../", import.meta.url);
const DRY_RUN = process.argv.includes("--dry-run");

/** Same values as `recipe-wizard/upload.ts`. */
const MAX_OUTPUT = 1200;
const WEBP_QUALITY = 82;

/**
 * Same rules as `lib/recipes/schema.ts` and the table checks — restated, because this file cannot
 * import the zod schema: it reaches its own imports through the `@/` alias, which Node does not
 * resolve. `storage.ts` and `utils.ts` are imported directly because they import nothing local.
 */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DIFFICULTIES = ["easy", "medium", "hard"];

const log = (message) => console.log(`seed: ${message}`);

main().catch((error) => {
  console.error(`seed: failed — ${error.message}`);
  process.exitCode = 1;
});

async function main() {
  const { recipes } = JSON.parse(await readFile(new URL("scripts/seed-data.json", ROOT), "utf8"));

  recipes.forEach(validate);
  const slugs = recipes.map((recipe) => recipe.slug);
  const duplicate = slugs.find((slug, index) => slugs.indexOf(slug) !== index);
  if (duplicate) throw new Error(`two titles both become the address "${duplicate}" — change one of them`);
  log(`${recipes.length} recipes valid`);

  const supabase = await signIn();

  // Prepared and uploaded before anything is deleted: a photo that cannot be fetched should stop the
  // run while the old data is still intact.
  log("preparing photos (download → square crop → webp)…");
  for (const recipe of recipes) {
    for (const source of photoSources(recipe)) {
      source.webp = await preparePhoto(source.url);
      // Wikimedia rate-limits clients that fetch in a burst.
      await sleep(2000);
    }
  }

  const { data: existing, error: readError } = await supabase.from("recipes").select("id, slug");
  if (readError) throw new Error(`could not read the existing recipes: ${readError.message}`);

  const oldPaths = await referencedPaths(supabase);

  if (DRY_RUN) {
    log(`dry run — would delete ${existing.length} recipes (${existing.map((recipe) => recipe.slug).join(", ") || "none"}) and ${oldPaths.length} photos`);
    log(`dry run — would insert ${recipes.length} recipes: ${recipes.map((recipe) => recipe.slug).join(", ")}`);
    return;
  }

  log("uploading photos…");
  const uploaded = [];
  try {
    for (const recipe of recipes) {
      for (const source of photoSources(recipe)) {
        source.path = await upload(supabase, source.webp);
        uploaded.push(source.path);
      }
    }
  } catch (error) {
    await removeFiles(supabase, uploaded);
    throw error;
  }

  // `.select()` because an RLS refusal deletes zero rows without raising — see deleteRecipe.
  // `.gt("id", 0)` because supabase-js refuses a delete with no filter at all.
  const { data: deleted, error: deleteError } = await supabase.from("recipes").delete().gt("id", 0).select("id");
  if (deleteError) {
    await removeFiles(supabase, uploaded);
    throw new Error(`could not delete the existing recipes: ${deleteError.message}`);
  }
  if (deleted.length !== existing.length) {
    log(`warning: expected to delete ${existing.length} recipes, deleted ${deleted.length}`);
  }
  log(`deleted ${deleted.length} recipes`);

  let failures = 0;
  for (const recipe of recipes) {
    const { error } = await supabase.rpc("save_recipe", { payload: toPayload(recipe) });
    if (error) {
      failures++;
      log(`  ✗ ${recipe.slug}: ${error.message}`);
      await removeFiles(
        supabase,
        photoSources(recipe).map((source) => source.path)
      );
    } else {
      log(`  ✓ ${recipe.slug}`);
    }
  }

  // After the rows are gone, never before, and never failing the run — the same ordering and the
  // same reasoning as deleteRecipe.
  await removeFiles(supabase, oldPaths);
  log(`removed ${oldPaths.length} old photos`);

  await supabase.auth.signOut({ scope: "local" });

  if (failures > 0) throw new Error(`${failures} recipe(s) were not saved`);

  // The script cannot call updateTag("recipes"): only the running app can clear its own cache.
  log("done. The public pages can show the old recipes for up to 15 minutes — saving any recipe or toggling one's publish state in /admin/manage clears that at once.");
}

/** Throws on anything save_recipe() or the table checks would reject, so the run stops before it deletes. */
function validate(recipe, index) {
  const where = `recipe ${index + 1} (${recipe.title ?? "untitled"})`;
  const fail = (message) => {
    throw new Error(`${where}: ${message}`);
  };
  const positive = (value, label, integer) => {
    if (value === null || value === undefined) return;
    if (typeof value !== "number" || !(value > 0) || (integer && !Number.isInteger(value))) fail(`${label} must be a positive ${integer ? "whole " : ""}number`);
  };

  if (typeof recipe.title !== "string" || recipe.title.trim() === "") fail("needs a title");

  // Derived, never read from the data file: the slug follows the title everywhere else (CLAUDE.md,
  // "The recipe wizard"), and a hand-typed one that disagreed with slugify() would change the
  // recipe's address the first time it is saved in the wizard. Set here so every later phase has it.
  recipe.slug = slugify(recipe.title);
  if (!SLUG_PATTERN.test(recipe.slug)) fail("the title has nothing in a–z or 0–9 to build an address from");
  if (recipe.difficulty != null && !DIFFICULTIES.includes(recipe.difficulty)) fail(`difficulty must be one of ${DIFFICULTIES.join(", ")}`);
  positive(recipe.prep_minutes, "prep_minutes", true);
  positive(recipe.cook_minutes, "cook_minutes", true);
  positive(recipe.servings, "servings", true);

  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) fail("needs at least one ingredient");
  recipe.ingredients.forEach((ingredient, i) => {
    if (typeof ingredient.name !== "string" || ingredient.name.trim() === "") fail(`ingredient ${i + 1} needs a name`);
    positive(ingredient.amount, `ingredient ${i + 1} amount`, false);
  });

  if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) fail("needs at least one step");
  recipe.steps.forEach((step, i) => {
    if (typeof step.instruction !== "string" || step.instruction.trim() === "") fail(`step ${i + 1} needs an instruction`);
  });

  for (const source of photoSources(recipe)) {
    if (typeof source.url !== "string" || !source.url.startsWith("https://")) fail("every photo needs an https url");
  }

  // Tags are ids, and ids are whatever the database's sequence handed out, so a data file cannot
  // name them. Refused rather than ignored, so a tag typed in here is not silently lost: tag the
  // seeded recipes in the wizard instead (docs/plans/recipe-tags).
  if (recipe.tags !== undefined || recipe.tag_ids !== undefined) fail("tags are not supported in the seed data — add them in the wizard after seeding");
}

/** The cover and any step photos, as the objects that will receive `webp` and `path`. */
function photoSources(recipe) {
  return [recipe.cover, ...recipe.steps.map((step) => step.image)].filter(Boolean);
}

/** The payload save_recipe() reads — the same shape the wizard's toPayload() sends. */
function toPayload(recipe) {
  return {
    title: recipe.title,
    slug: recipe.slug,
    description: recipe.description ?? null,
    difficulty: recipe.difficulty ?? null,
    prep_minutes: recipe.prep_minutes ?? null,
    cook_minutes: recipe.cook_minutes ?? null,
    servings: recipe.servings ?? null,
    // Always null, as the wizard sends it on create. The wizard has no notes field; on edit it sends
    // the saved notes back untouched (toPayload's `saved` argument), so a value here would survive
    // an edit — there is simply nothing in the UI to type one into yet.
    notes: null,
    published: recipe.published ?? false,
    ingredients: recipe.ingredients.map(({ name, amount, unit }) => ({ name, amount: amount ?? null, unit: unit ?? null })),
    steps: recipe.steps.map(({ instruction, note, image }) => ({ instruction, note: note ?? null, image_path: image?.path ?? null })),
    // Flagged primary explicitly: an image row without the flag renders nowhere (see the
    // save_recipe_images migration).
    images: recipe.cover ? [{ storage_path: recipe.cover.path, is_primary: true }] : [],
    // Always empty — see the end of validate(). Sent anyway so this stays the wizard's shape, as
    // `detailsSchema.tag_ids` has it.
    tag_ids: [],
  };
}

async function signIn() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing — run this through `npm run seed`, which loads .env.local");

  const credentials = await readCredentials();
  if (!credentials.LOGIN_EMAIL || !credentials.LOGIN_PASSWORD) throw new Error("fill LOGIN_EMAIL and LOGIN_PASSWORD in .credentials.local");

  // In memory only: the session dies with the process and touches no file or browser.
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.auth.signInWithPassword({ email: credentials.LOGIN_EMAIL, password: credentials.LOGIN_PASSWORD });
  if (error) throw new Error(`sign-in failed: ${error.message}`);

  log("signed in");
  return supabase;
}

/** Minimal dotenv, as in dev-login.mjs. The values never leave this process. */
async function readCredentials() {
  let raw;
  try {
    raw = await readFile(new URL(".credentials.local", ROOT), "utf8");
  } catch {
    throw new Error(".credentials.local not found — see scripts/dev-login.mjs");
  }
  return Object.fromEntries(
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()])
  );
}

/** Download → orient → centre square → ≤1200px → webp. */
async function preparePhoto(url) {
  const original = await download(url);

  // rotate() with no argument applies the EXIF orientation, the job `imageOrientation: "from-image"`
  // does in the browser pipeline.
  const { data, info } = await sharp(original).rotate().toBuffer({ resolveWithObject: true });
  const side = Math.min(info.width, info.height);
  const output = Math.min(MAX_OUTPUT, side);

  return sharp(data)
    .extract({ left: Math.floor((info.width - side) / 2), top: Math.floor((info.height - side) / 2), width: side, height: side })
    .resize(output, output)
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();
}

/**
 * Wikimedia answers a burst with 429 and a `Retry-After`; honouring it is what gets the next request
 * through. Gives up after five tries, which is still before anything has been deleted.
 */
async function download(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { "User-Agent": "recipe-seed-script/1.0" } });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (response.status !== 429 || attempt === 5) throw new Error(`could not download ${url}: HTTP ${response.status}`);

    const wait = Math.min(Number(response.headers.get("retry-after")) || 10 * attempt, 120);
    log(`  rate-limited, retrying in ${wait}s…`);
    await sleep(wait * 1000);
  }
}

async function upload(supabase, webp) {
  const path = buildImagePath();
  if (!IMAGE_PATH_PATTERN.test(path)) throw new Error(`built a path the schema would reject: ${path}`);

  // A Blob with its type set, not a Buffer with `contentType`: that is what the bucket's MIME
  // allowlist reliably sees — see the note on convertToBlob in recipe-wizard/upload.ts.
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, new Blob([webp], { type: "image/webp" }), { cacheControl: "31536000" });
  if (error) throw new Error(`photo upload failed: ${error.message}`);

  return path;
}

/** Every bucket path a recipe row currently points at. */
async function referencedPaths(supabase) {
  const [images, steps] = await Promise.all([supabase.from("recipe_images").select("storage_path"), supabase.from("recipe_steps").select("image_path").not("image_path", "is", null)]);
  if (images.error || steps.error) throw new Error(`could not read the existing photo paths: ${(images.error ?? steps.error).message}`);
  return [...images.data.map((row) => row.storage_path), ...steps.data.map((row) => row.image_path)];
}

/** Best effort, never throws — a leaked file is the sweep's job, not a reason to fail. */
async function removeFiles(supabase, paths) {
  const real = paths.filter(Boolean);
  if (real.length === 0) return;
  try {
    await supabase.storage.from(IMAGE_BUCKET).remove(real);
  } catch {
    // Deliberately swallowed.
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
