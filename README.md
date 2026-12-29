# Geleceğim Nerede? — Kariyer Keşif Platformu

Kariyer keşfetmek isteyen herkes için meslek ve röportaj platformu. **Vanilla HTML + CSS + JavaScript (ES modülleri)**, build adımı yok.

> Durum: **Adım 0**, **Adım 1 (Ana Ekran)**, **Adım 2 (İkincil Keşif & Kariyer Testi)**, **Adım 3 (Admin Paneli / Yönetim Kontrolü)** ve **Adım 4 (`hasRealData` Veri Ayrımı & Son Cilalama)** tamamlandı.

## Çalıştırma

ES modülleri ve `fetch` kullanıldığı için `file://` ile açılamaz; basit bir statik sunucu yeterli:

```bash
npm start            # = python3 -m http.server 5173
# sonra http://localhost:5173
```

## Klasör yapısı (katman bazlı)

```text
index.html              Uygulama kabuğu
reference/              Ek 1 / Ek 2 / Ek 3 referans görselleri
src/
├── main.js             Başlatıcı: veri yükle → router → layout + sayfa render ve temizleme
├── router.js           Hash tabanlı router (#/yol), :param ve :param? desteği
├── utils.js            esc (HTML kaçış), yerel ISO tarih ve biçimlendirme yardımcıları
├── components/         Ortak bileşenler (HTML string döndüren fonksiyonlar)
│   ├── Layout.js       public (Navbar+Footer) ve admin (Sidebar+Topbar) kabukları
│   ├── Navbar.js  Footer.js  Logo.js  Button.js  Badge.js (Badge, Chip)
│   ├── Card.js         Card, InterviewCard, ProfessionCard
│   ├── VideoPlayer.js  ChartCard.js  DataTable.js
│   ├── AdminSidebar.js AdminTopbar.js  StubPanel.js
├── pages/              HomePage, DetailPage, InterviewPage, QuizPage, AdminPage
│                       + ComingSoonPage, NotFoundPage, StyleGuidePage
├── data/               JSON veriler + şemalar + yükleyici + sorgular
│   ├── sectors.json professions.json speakers.json interviews.json liveStreams.json admin.json quiz.json
│   ├── schema.js       Şemalar, ilişkiler, validateAll()
│   ├── queries.js      Arama, filtreleme, benzer içerik ve kariyer testi puanlama motoru
│   └── index.js        loadData(), hasRealData tek seferlik geçiş ve localStorage kalıcılığı
├── styles/             tokens.css → theme.css → base.css → layout.css → components.css → home.css → secondary.css → admin.css
└── assets/             logo-icon.svg, logo-icon-dark.svg, favicon.svg, icons.js
```

## Örnek içerik ve yayın akışı

- İlk açılışta örnek röportajlar ve tanıtım metni gösterilir.
- Yönetici panelinde incelemede kaydedilen röportajlar yalnızca yönetim listesinde görünür. İlk gerçek röportaj yayımlandığında örnek röportajlar görünümden çıkar.
- İlk yayın ana vitrine yerleştirilir. Röportaj Yönetimi içindeki Ana Ekran Seçimi bölümünden vitrin ve öne çıkanlar değiştirilebilir.
- İzlenmeler gerçek videonun oynatılmasıyla, test sonuçları test tamamlandığında sayılır. Aylık grafik etkinliğin gerçekleştiği ayı kullanır. Önceden kaydedilmiş izlenmeler için aylık geçmiş oluşturulmaz.
- Veriler ve sayaçlar şu anda yalnızca ilgili tarayıcının yerel depolamasında tutulur. Farklı ziyaretçilerin ortak içerik ve istatistik görmesi için ileride ortak bir veri kaynağı gerekir.
- Başlangıç meslekleri, sektörler ve test soruları katalog için korunur.

## Kontroller

`npm test` taslak, yayın, ana ekran seçimi, sayaç ve yeniden yükleme akışlarını geçici bellek üzerinde çalıştırır. Mevcut tarayıcı kayıtlarını değiştirmez.

## Rotalar

| Rota | Sayfa | Layout |
|---|---|---|
| `#/` | Ana Ekran (Keşfet) | public |
| `#/roportajlar` | Röportajlar Arşivi (arama, sektör filtresi, sıralama) | public |
| `#/roportaj/:slug` | Röportaj Detay & Video Oynatıcı | public |
| `#/alan` , `#/alan/:slug` | Meslekler & Meslek Detayı | public |
| `#/test` | Bana Hangi Alan Uyar? (Kariyer Testi) | public |
| `#/admin` , `#/admin/:section` | Admin Paneli | admin |
| `#/yol-haritam` `#/canli` | Plan dışı menü bağlantıları (ComingSoon) | public |
| `#/stil` | Stil rehberi (geliştirici) | public |

## Tasarım tokenları

`src/styles/tokens.css` ham değerleri, `theme.css` anlamsal rolleri tutar. Bileşen ve sayfa CSS dosyalarında doğrudan hex kullanılmaz.

| Rol | Değişken | Hex |
|---|---|---|
| Koyu Lacivert (dominant) | `--brand-navy` | `#0F172A` |
| Ana Mavi | `--brand-blue` | `#2563EB` |
| Mercan / Kırmızı | `--brand-coral` | `#F43F5E` |
| Turkuaz / Yeşil | `--brand-teal` | `#0D9488` |

## Sunum ve GitHub Pages

Sunum akışı ve yayın adımları için [SUNUM.md](SUNUM.md) dosyasına bakın.
`npm run build:pages` statik yayın dosyalarını `dist/` içine hazırlar.
Genel arama meslekleri, alanları ve röportajları birlikte listeler.

## Supabase bağlantısı (yerel ve GitHub Pages uyumlu)

Uygulama `src/runtime-config.js` ve `src/data/supabaseClient.js` üzerinden tarayıcıdan doğrudan Supabase REST & Auth API’sine bağlanır; yerel veritabanı sunucusu veya veritabanı şifresi gerektirmez ve **GitHub Pages** dahil tüm statik sunucularda çalışır.

1. **Yönetici hesabı oluşturma:** Supabase Dashboard → **Authentication → Users** bölümünden yönetici e-posta ve şifrenizi oluşturun, ardından oluşan kullanıcının `id` ve `email` bilgisini `public.admin_users` tablosuna ekleyin.
2. **Giriş yapma:** Sitede `#/admin` sayfasına gidip oluşturduğunuz yönetici e-posta ve şifresiyle giriş yapın.
3. **İlk veri aktarımı:** İlk bağlantıda **Yönetici Paneli → Sistem Ayarları** bölümündeki **Yerel kayıtları Supabase’e aktar** düğmesini kullanın. Bu işlem tarayıcıdaki röportaj, kullanıcı, yorum, ayar ve sayaç kayıtlarını ortak veritabanına gönderir.

### Güvenlik mimarisi

- `public.public_state` ve `public.metric_totals`: Yalnızca yayımlanmış içerikleri ve anonim sayaçları içerir; ziyaretçiler okuyabilir.
- `public.admin_state`: Taslak röportajlar, öğrenci/kurum kayıtları ve yönetici ayarlarını tutar; yalnızca `public.admin_users` içindeki yetkili yöneticiler erişebilir.
- `public.feedback_submissions`: Ziyaretçiler yalnızca `review` durumunda yeni geri bildirim gönderebilir; okuma, onaylama ve silme yalnızca yetkili yöneticilere açıktır.
- `public.metric_events`: İzlenme, test tamamlama ve paylaşım olayları satır düzeyinde doğrulanarak kaydedilir.
