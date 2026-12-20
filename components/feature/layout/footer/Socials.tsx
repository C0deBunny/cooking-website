// import components
import { Mail } from "lucide-react";
import { Instagram, Facebook } from "./BrandIcons";

/**
 * The footer's three icon links.
 *
 * Each link is padded to 34×34 around its 18px icon so it is a fair tap target — before, a link was
 * its icon plus a line box, 18×24 (mobile-friendly audit P3). The row looks exactly as it did:
 * `gap-0` plus 8px on each side keeps the icons 16px apart, the old `gap-4`, and `-m-2` on the row
 * hands the padding back so the gap to the footer links beside it is unchanged too. 34 and not the
 * ideal 44 because 44 would need the targets to overlap at this spacing, and a tap in an overlap
 * goes to whichever link is painted last — not necessarily the one under the thumb.
 */
export default function Socials() {
  return (
    <div className="-m-2 flex items-center text-paper-ink">
      <a href="" aria-label="Email" className="grid place-items-center p-2 hover:opacity-70">
        {/* TODO: Add link to email */}
        <Mail className="size-4.5" />
      </a>

      <a href="https://www.facebook.com/ChiquethaVolkerts" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="grid place-items-center p-2 hover:opacity-70">
        <Facebook className="size-4.5" />
      </a>

      <a href="" aria-label="Instagram" className="grid place-items-center p-2 hover:opacity-70">
        {/* TODO: Add link to Instagram */}
        <Instagram className="size-4.5" />
      </a>
    </div>
  );
}
