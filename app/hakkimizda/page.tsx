import About from "./About";
import {
  FOUNDER_ID,
  ORGANIZATION_ID,
  SITE_URL,
  WEBSITE_ID,
  pageMetadata,
  serializeJsonLd,
} from "@/lib/seo";

export const metadata = pageMetadata(
  "Hakkımızda ve Kurucumuz Asghar Afshari",
  "HalApp, Asghar Afshari tarafından Lister Makine çatısı altında geliştirilen dijital toptancı hali. Üretici, tüccar ve alıcıları doğrudan buluşturur.",
  "/hakkimizda",
);

const about = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": `${SITE_URL}/hakkimizda#webpage`,
      url: `${SITE_URL}/hakkimizda`,
      name: "HalApp Hakkında ve Kurucusu Asghar Afshari",
      inLanguage: "tr-TR",
      isPartOf: { "@id": WEBSITE_ID },
      about: { "@id": ORGANIZATION_ID },
      mainEntity: { "@id": FOUNDER_ID },
      breadcrumb: { "@id": `${SITE_URL}/hakkimizda#breadcrumb` },
    },
    {
      "@type": "Person",
      "@id": FOUNDER_ID,
      name: "Asghar Afshari",
      jobTitle: "HalApp kurucusu",
      url: `${SITE_URL}/hakkimizda#asghar-afshari`,
      image: `${SITE_URL}/halapp-kurucu.webp`,
      worksFor: { "@id": ORGANIZATION_ID },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}/hakkimizda#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "Hakkımızda",
          item: `${SITE_URL}/hakkimizda`,
        },
      ],
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(about) }}
      />
      <About />
    </>
  );
}
