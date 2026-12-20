import type { Metadata } from "next";

export const SITE_URL = "https://halapp.app";
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const FOUNDER_ID = `${SITE_URL}/hakkimizda#asghar-afshari`;
export const SOCIAL_IMAGE = `${SITE_URL}/og-image.png`;

export const OFFICIAL_SOCIAL_PROFILES = {
  instagram: "https://www.instagram.com/halapp.turkiye/",
  facebook: "https://www.facebook.com/profile.php?id=61597946335928",
  youtube: "https://www.youtube.com/@HalAppTVTurkiye",
} as const;

export function listingPath(listing: {
  id: string;
  public_no?: string | null;
}) {
  return "/pazar/" + encodeURIComponent(listing.public_no || listing.id);
}

export function pageMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  const url = new URL(path, SITE_URL).toString();
  const images = [
    {
      url: SOCIAL_IMAGE,
      width: 1200,
      height: 630,
      alt: "HalApp — Türkiye’nin Dijital Toptancı Hali",
    },
  ];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "HalApp",
      locale: "tr_TR",
      type: "website",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "HalApp",
  url: SITE_URL,
  logo: `${SITE_URL}/halapp-logo.png`,
  sameAs: Object.values(OFFICIAL_SOCIAL_PROFILES),
  description: "Üretici, tüccar ve alıcıları buluşturan dijital toptancı hali.",
  founder: {
    "@type": "Person",
    "@id": FOUNDER_ID,
    name: "Asghar Afshari",
    url: `${SITE_URL}/hakkimizda`,
  },
  parentOrganization: {
    "@type": "Organization",
    name: "Lister Makine Endüstri Sanayi ve Ticaret Ltd. Şti.",
    url: "https://lister.com.tr",
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    url: `${SITE_URL}/support`,
  },
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: "HalApp",
  alternateName: "HalApp Dijital Toptancı Hali",
  url: SITE_URL,
  inLanguage: "tr-TR",
  publisher: { "@id": ORGANIZATION_ID },
  description:
    "Türkiye'nin dijital toptancı hali. Meyve, sebze ve tarım ürünleri için ilan, alım-satım ve pazar istihbaratı platformu.",
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/pazar?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};
