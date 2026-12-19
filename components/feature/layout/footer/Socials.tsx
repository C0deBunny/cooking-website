// import components
import { Mail } from "lucide-react";
import { Instagram, Facebook } from "./BrandIcons";

export default function Socials() {
  return (
    <div className="flex items-center gap-4 text-paper-ink">
      <a href="" aria-label="Email" className="hover:opacity-70">
        {/* TODO: Add link to email */}
        <Mail className="inline-block size-4.5" />
      </a>

      <a href="https://www.facebook.com/ChiquethaVolkerts" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:opacity-70">
        <Facebook className="inline-block size-4.5" />
      </a>

      <a href="" aria-label="Instagram" className="hover:opacity-70">
        {/* TODO: Add link to Instagram */}
        <Instagram className="inline-block size-4.5" />
      </a>
    </div>
  );
}
