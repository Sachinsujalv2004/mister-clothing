import type { Metadata } from "next";
import {Archivo} from "next/font/google";
import "./styles.css";

const bodyFont=Archivo({variable:"--font-body",subsets:["latin"],axes:["wdth"]});
const displayFont=Archivo({variable:"--font-display",subsets:["latin"],axes:["wdth"]});

export const metadata: Metadata = {
  title: "Mister Clothing — stock room",
  description: "Private menswear stock and catalogue workspace for Mister Clothing",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${bodyFont.variable} ${displayFont.variable}`}>{children}</body></html>;
}
