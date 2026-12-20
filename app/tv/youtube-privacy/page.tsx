import Link from "next/link";
export const metadata={title:"HalApp TV – YouTube izinleri ve gizlilik",alternates:{canonical:"/tv/youtube-privacy"}};
export default function YoutubePrivacy(){return <main className="mx-auto max-w-3xl px-5 py-12 space-y-5">
 <Link href="/tv" className="underline">← HalApp TV</Link>
 <h1 className="text-3xl font-bold">YouTube yorum paylaşımı ve gizlilik</h1>
 <p>HalApp TV izlemek için Google hesabı gerekmez. YouTube’a yorum paylaşımı isteğe bağlıdır ve YouTube API Hizmetleri kullanılarak yapılır. Yalnızca kendi onaylanmış HalApp yorumunu seçerek ve Google izin ekranında onay vererek paylaşabilirsin.</p>
 <p>İzin verildiğinde HalApp kısa süreli erişim jetonunu yalnızca seçilen yorumun mevcut resmî HalApp TV yayınına gönderilmesi için kullanır. Google parolanı, erişim veya yenileme jetonunu, Google profil bilgilerini ya da YouTube kullanıcı kimliğini veritabanında saklamaz. Çift gönderimi önlemek için HalApp yorumunun gönderim durumu ve yayın kimliği kaydedilir.</p>
 <p>YouTube’da yorumun ve YouTube kanal kimliğin herkese açık olabilir. HalApp’taki yorum denetimi ile YouTube’daki yorum yönetimi ayrıdır. HalApp’ta bir yorumun gizlenmesi YouTube’daki kopyasını otomatik silmez. YouTube yorumunu kendi YouTube hesabından yönetebilirsin.</p>
 <p>Bu özelliğin kullanımı <a className="underline" href="https://www.youtube.com/t/terms">YouTube Hizmet Şartları</a> ve <a className="underline" href="https://policies.google.com/privacy">Google Gizlilik Politikası</a> ile ilişkilidir. İznini <a className="underline" href="https://myaccount.google.com/permissions">Google hesabındaki bağlantılı uygulamalar</a> bölümünden iptal edebilirsin. Her yorum için ayrı paylaşım eylemi gerekir.</p>
 <p>HalApp verilerinle ilgili silme veya diğer talepler için <Link className="underline" href="/privacy">HalApp Gizlilik ve Çerez Politikası</Link> içindeki iletişim kanalını kullan.</p>
 <h2 className="text-xl font-bold">English summary</h2>
 <p>Watching does not require Google sign-in. HalApp uses YouTube API Services only for an explicitly selected, approved comment after your Google consent. Access and refresh tokens and your Google profile identity are not stored. A local delivery record prevents duplicate posts. Your YouTube comment and identity may be public on YouTube. You can revoke access in your Google Account and manage your comment on YouTube separately.</p>
 </main>;}
