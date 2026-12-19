/**
 * A link written in pen; on hover or keyboard focus it gets circled, the wobbly ring of a ballpoint
 * drawn round a word. The border is always there and only changes colour, so the circle appearing
 * never shifts the row. It doubles as the focus indicator, hence `outline-none`.
 *
 * A class string, not a component: the navbar and the footer put it on next/link's `Link`.
 */
export const PEN_LINK =
  "rounded-[255px_15px_225px_15px/15px_225px_15px_255px] border-2 border-transparent px-1.5 py-0.5 font-hand text-[15px] leading-6 text-paper-ink outline-none transition-colors hover:border-paper-ink focus-visible:border-paper-ink sm:px-2.5 sm:text-base";
