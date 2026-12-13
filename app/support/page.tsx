import SupportCenterClient from "./ui/support-center-client";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/support" },
  title: "Destek Merkezi",
  description: "İlan, ödeme, üyelik ve hesap doğrulama sorularına yanıt bulun. Destek talebi oluşturun ve durumunu takip edin.",
};

export default function SupportPage() {
  return <SupportCenterClient />;
}