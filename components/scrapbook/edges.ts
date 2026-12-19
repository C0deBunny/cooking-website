/**
 * Torn-paper edges and cut shapes for the scrapbook pieces, as fixed `clip-path` values.
 *
 * **Written out, never generated at render.** They came from a seeded generator once
 * (docs/plans/scrapbook-album-theme/assets/02-scrapbook-themes.html has it); computing them per
 * render buys nothing, and a *random* edge would abort the prerender — Next patches Math.random
 * (CLAUDE.md, Caching & rendering) — and differ between server and client.
 *
 * Depths are in px and positions in %, so an edge keeps the same raggedness at any width.
 * `clip-path` also clips the element's own box-shadow and outline: a torn piece takes its shadow
 * from a sibling layer, and nothing focusable is torn except LuggageTag, which draws its focus ring
 * inside the shape.
 */

/** Straight on three sides, torn along the bottom (0–7px deep). The navbar's paper strip. */
export const TORN_BOTTOM =
  "polygon(0 0,100% 0,100% calc(100% - 3.6px),97.92% calc(100% - 3.7px),95.83% calc(100% - 4.3px),93.75% calc(100% - 4.1px),91.67% calc(100% - 6.0px),89.58% calc(100% - 3.8px),87.5% calc(100% - 0.6px),85.42% calc(100% - 3.7px),83.33% calc(100% - 4.3px),81.25% calc(100% - 3.2px),79.17% calc(100% - 3.4px),77.08% calc(100% - 5.9px),75% calc(100% - 2.9px),72.92% calc(100% - 4.7px),70.83% calc(100% - 4.8px),68.75% calc(100% - 1.1px),66.67% calc(100% - 1.2px),64.58% calc(100% - 1.9px),62.5% calc(100% - 2.8px),60.42% calc(100% - 2.6px),58.33% calc(100% - 4.1px),56.25% calc(100% - 0.9px),54.17% calc(100% - 4.2px),52.08% calc(100% - 4.0px),50% calc(100% - 2.9px),47.92% calc(100% - 5.9px),45.83% calc(100% - 5.6px),43.75% calc(100% - 5.4px),41.67% calc(100% - 2.2px),39.58% calc(100% - 4.4px),37.5% calc(100% - 1.8px),35.42% calc(100% - 0.4px),33.33% calc(100% - 5.2px),31.25% calc(100% - 6.8px),29.17% calc(100% - 2.1px),27.08% calc(100% - 1.0px),25% calc(100% - 5.2px),22.92% calc(100% - 2.4px),20.83% calc(100% - 3.9px),18.75% calc(100% - 4.0px),16.67% calc(100% - 5.9px),14.58% calc(100% - 1.0px),12.5% calc(100% - 5.9px),10.42% calc(100% - 5.7px),8.33% calc(100% - 2.7px),6.25% calc(100% - 0.2px),4.17% calc(100% - 0.5px),2.08% calc(100% - 5.9px),0% calc(100% - 3.5px))";

/** Torn along the top and bottom (0–4px deep), cut straight at the sides. The lined scrap. */
export const TORN_TOP_BOTTOM =
  "polygon(0% 2.8px,3.33% 3.1px,6.67% 0.9px,10% 2.5px,13.33% 0.3px,16.67% 2.4px,20% 2.9px,23.33% 1.8px,26.67% 3.6px,30% 0.9px,33.33% 3.1px,36.67% 3.0px,40% 2.6px,43.33% 0.1px,46.67% 1.9px,50% 1.2px,53.33% 3.6px,56.67% 1.2px,60% 3.0px,63.33% 2.9px,66.67% 1.0px,70% 0.1px,73.33% 3.2px,76.67% 0.8px,80% 1.1px,83.33% 0.5px,86.67% 1.9px,90% 4.0px,93.33% 1.0px,96.67% 0.3px,100% 3.4px,100% calc(100% - 1.3px),96.67% calc(100% - 1.6px),93.33% calc(100% - 3.9px),90% calc(100% - 1.1px),86.67% calc(100% - 1.5px),83.33% calc(100% - 0.9px),80% calc(100% - 3.5px),76.67% calc(100% - 2.9px),73.33% calc(100% - 3.5px),70% calc(100% - 2.0px),66.67% calc(100% - 3.2px),63.33% calc(100% - 2.6px),60% calc(100% - 0.6px),56.67% calc(100% - 2.5px),53.33% calc(100% - 2.3px),50% calc(100% - 1.3px),46.67% calc(100% - 3.1px),43.33% calc(100% - 2.4px),40% calc(100% - 0.0px),36.67% calc(100% - 3.7px),33.33% calc(100% - 1.4px),30% calc(100% - 1.4px),26.67% calc(100% - 3.5px),23.33% calc(100% - 1.0px),20% calc(100% - 0.7px),16.67% calc(100% - 3.3px),13.33% calc(100% - 1.1px),10% calc(100% - 4.0px),6.67% calc(100% - 0.1px),3.33% calc(100% - 1.4px),0% calc(100% - 3.0px))";

/** Washi tape's zigzag torn-off ends. */
export const WASHI_ENDS = "polygon(0 0,100% 0,97% 25%,100% 50%,97% 75%,100% 100%,0 100%,3% 75%,0 50%,3% 25%)";

/** A luggage tag: square right end, the left end cut to a point where the hole is punched. */
export const TAG_SHAPE = "polygon(18px 0,100% 0,100% 100%,18px 100%,0 50%)";
