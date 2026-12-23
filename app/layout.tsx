// import types
import type { Metadata } from "next";

// import fonts
import { Alan_Sans, Fraunces, Kalam } from "next/font/google";

// import lib
import { SITE_NAME } from "@/lib/site";

// import styles
import "./globals.css";

// import components
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import ThemeProvider from "@/components/feature/layout/navbar/theme/NextThemesProvider";
import Navbar from "@/components/feature/layout/navbar/Navbar";
import Footer from "@/components/feature/layout/footer/Footer";

const fontSans = Alan_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

// The recipe cards' handwritten titles. A webfont rather than a system hand like Segoe Print,
// which only Windows has — every other platform would fall back to something unrelated.
const fontHand = Kalam({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-hand",
});

// The album's printed type: headlines set on cut-out paper strips, as if clipped from a magazine
// (components/scrapbook/PaperStrip.tsx). Kalam stays the pen; this is the print beside it.
const fontStrip = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-strip",
});

export const metadata: Metadata = {
  // Pages that set a title get the site name after it, in the tab and in link previews alike.
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "Author: C0deBunny",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* album-page: the kraft album page under every public route (globals.css says why it is on
          <body>). /admin and /dev paint over it in their own layouts. */}
      <body className={`${fontSans.variable} ${fontHand.variable} ${fontStrip.variable} album-page antialiased min-h-dvh flex flex-col`}>
        <ThemeProvider>
          <Navbar />
          {/* A single 1fr row, so the page's root element is stretched to the region's height without
              having to opt in. A flex column would not do this: in a column, stretch applies to the
              cross axis (width), so the child would still collapse to its content height and leave a
              dead band above the footer. The row grows past 1fr when the page is taller than the
              viewport, so long pages are unaffected. */}
          <main className="w-full flex-1 grid grid-rows-[1fr]">{children}</main>
          <Footer />
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
