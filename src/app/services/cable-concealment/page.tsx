import type { Metadata } from "next";
import { canonical, buildTitle, buildDescription } from "@/lib/seo";
import { localBusinessJSONLD, serviceJSONLD } from "@/lib/schema";
import { BASE } from "@/lib/urls";
import JsonLd from "@/components/seo/JsonLd";
import CableConcealmentClient from "./client";

export const metadata: Metadata = {
  title: buildTitle("Cable Concealment"),
  description: buildDescription(
    "Hide HDMI, audio, and data cables in the wall with a clean, professional finish."
  ),
  alternates: {
    canonical: canonical("/services/cable-concealment"),
  },
  openGraph: {
    title: buildTitle("Cable Concealment"),
    description:
      "Hide HDMI, audio, and data cables in the wall with a clean, professional finish.",
    url: canonical("/services/cable-concealment"),
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: buildTitle("Cable Concealment"),
    description:
      "In-wall HDMI, audio, and data cable routing with a professional finish.",
  },
};



export default function Page() {
  return (
    <>
      {/* JSON-LD Schema */}
      <JsonLd
        data={localBusinessJSONLD({
          url: canonical("/"),
          telephone: "+13238638146",
          logoUrl: `${BASE}/images/brand/ice-mountn-tv-mounting-logo.webp`,
          address: { city: "Los Angeles", region: "CA", country: "US" }
        })}
      />
      <JsonLd
        data={serviceJSONLD({
          url: canonical("/services/cable-concealment"),
          name: "Cable Concealment",
          description: "Professional in-wall concealment of HDMI, audio, and data cables for a clean look.",
          areaName: "Los Angeles",
          providerUrl: canonical("/")
        })}
      />
      <CableConcealmentClient />
    </>
  );
}
