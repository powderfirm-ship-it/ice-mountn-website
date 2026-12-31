import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "In-Wall Cable Concealment Los Angeles | $199+ | Hide TV Cables | Ice Mount'n",
  description: "Professional in-wall cable concealment in Los Angeles starting at $199. Hide HDMI, audio, and data cables with a clean finish. Call (323) 863-8146.",
  keywords: "cable concealment Los Angeles, hide TV cables, in-wall cable routing, TV cable management, wire hiding service",
  openGraph: {
    title: "In-Wall Cable Concealment Los Angeles | Ice Mount'n",
    description: "Professional in-wall concealment of HDMI, audio, and data cables for a clean look.",
    images: ["/images/cable-concealment.jpg"],
    type: "website",
  },
  alternates: {
    canonical: "/services/cable-concealment",
  },
};

export default function CableConcealmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
