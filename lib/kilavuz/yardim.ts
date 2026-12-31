// Deneme senaryoları, sorun çözme, sözlük ve yenilikler.

/** [yapılacak iş, beklenen sonuç, sayfa id] */
export type SenaryoAdim = [string, string, string?];
export type Senaryo = { id: string; ad: string; sure: string; amac: string; adimlar: SenaryoAdim[]; temizlik?: string[] };

export const SENARYOLAR: Senaryo[] = [
  {
    id: "bastan-sona",
    ad: "Bir siparişi baştan sona götürme",
    sure: "Temel senaryo",
    amac: "Müşteri siparişinden sevke kadar bütün yolu görmek.",
    adimlar: [
      ["Veri Girişi > Müşteri Siparişi'nde İş Emri No: ORNEK1, Başlangıç İmalat No: 990001, listeden bir müşteri ve ürün tipi, Proje Adı: ORNEK PROJE, Adet: 2 yazın. Siyah sac: 1000. Kaydedin.", "\"Sıradaki adım: Veri Girişi > Proje Siparişi\" mesajı çıkar.", "veri-girisi--musteri-siparisi"],
      ["Üretim > Üretim Takip'te 990001 arayın.", "Kayıt bulunamaz. Projesi girilmeyen sipariş üretime düşmez.", "uretim--takip"],
      ["Kayıtlar > Sipariş Akışı'nda ORNEK arayın, Proje gir'e basın.", "Proje formu, bu sipariş seçili olarak açılır.", "kayitlar--siparis-akisi"],
      ["Projeyi yapan kişiyi seçin, başlama ve bitiş tarihine 5 gün arayla iki tarih yazın (ilk ve son gün dahil), tedarikçi terminini girin. Kaydedin.", "\"Sipariş üretime düştü (2 adet, Beklemede)\" mesajı çıkar.", "veri-girisi--proje-siparisi"],
      ["Üretim Takip'te yeniden 990001 arayın.", "Araç \"Beklemede\" görünür. İkincisi 990002'dir.", "uretim--takip"],
      ["Sipariş Akışı'nda ORNEK arayıp \"Satın almaları yapıldı\" düğmesine basın.", "Durum \"Üretime alınmayı bekliyor\" olur.", "kayitlar--siparis-akisi"],
      ["Aynı satırda \"Üretime Al (2)\" düğmesine basın.", "\"2 kayıt üretime alındı\" mesajı çıkar, durum \"Üretimde\" olur.", "kayitlar--siparis-akisi"],
      ["Veri Girişi > Üretim Aşamaları'nda 990001'i seçip ilk aşamada ✓'e basın.", "İlerleme %8 olur.", "veri-girisi--uretim-asamalari"],
      ["Üretim Takip'te 990001 için Tamamlandı Yap'a basın ve onaylayın.", "Araç %100 ve Tamamlandı olur.", "uretim--takip"],
      ["Ana Sayfa'ya dönün.", "Toplam Sipariş 1, Üretim Kaydı 2, Toplam KG 1.000 artmıştır.", "dashboard"],
    ],
    temizlik: [
      "Üretim > Üretim Projeleri'nde 990001 ve 990002'yi silin.",
      "Kayıtlar > Proje Siparişleri'nde ORNEK PROJE'yi silin.",
      "Kayıtlar > Müşteri Siparişleri'nde 990001'i silin.",
    ],
  },
  {
    id: "ayar-yansimasi",
    ad: "Ayarlar'a eklenenin diğer sayfalara gitmesi",
    sure: "Kısa",
    amac: "Ayarlar'ın bütün sayfaları nasıl beslediğini görmek.",
    adimlar: [
      ["Ayarlar > Üretim Personelleri'ne ORNEK KİŞİ ekleyin.", "Kişi listede görünür.", "settings--personeller"],
      ["Üretim > Kapasite Planlama'da personel listesini açın.", "ORNEK KİŞİ listededir.", "uretim--kapasite"],
      ["Ayarlar > Mail Ayarları'na ORNEK MAIL ve ornek@ornek.com ekleyin.", "Adres listede görünür.", "settings--mail-ayarlari"],
      ["Veri Girişi > Toplantı Kararı'nda sayfanın altındaki mail kişilerine bakın.", "ORNEK MAIL seçilebilir.", "veri-girisi--toplanti-karari"],
      ["Ayarlar > Tedarikçiler'e ORNEK FİRMA ekleyin.", "Firma listede görünür.", "settings--tedarikciler"],
      ["Veri Girişi > Proje Siparişi'nde Tedarikçi listesini açın.", "ORNEK FİRMA listededir.", "veri-girisi--proje-siparisi"],
    ],
    temizlik: ["Eklediğiniz kişiyi ve maili silin, tedarikçiyi pasif yapın."],
  },
  {
    id: "tatil-mesaisi",
    ad: "Tatil gününde mesai",
    sure: "Kısa",
    amac: "Tatil listesinin planlamaya ve mesai raporuna etkisini görmek.",
    adimlar: [
      ["Ayarlar > Resmi Tatiller'e bu hafta içinden bir gün ekleyin, açıklamasına ORNEK TATİL yazın.", "Gün listeye eklenir. İlk sayfada görünmüyorsa sonraki sayfaya geçin.", "settings--tatiller"],
      ["Üretim > Üretim Planlama'yı açın.", "O gün takvimde kırmızıdır.", "uretim--planlama"],
      ["Kapasite Planlama'da bir araç ve personel seçin, tarih olarak o günü, Gerçekleşen Saat olarak 8 yazıp kaydedin.", "Program \"Tatil günü çalışması olarak kaydedilsin mi?\" diye sorar.", "uretim--kapasite"],
      ["\"Ay ve kişi dökümünü aç\"a basın.", "O ayın Resmi tatil ve Fazla mesai sütunları 8 saat artmıştır.", "uretim--kapasite"],
    ],
    temizlik: ["Kapasite Planlama'daki kaydı silin.", "Ayarlar > Resmi Tatiller'den ORNEK TATİL'i silin."],
  },
  {
    id: "adam-saat",
    ad: "İşin adam-saatini girme",
    sure: "Kısa",
    amac: "Kim, hangi araçta, kaç saat çalıştı sorusunun cevabını görmek.",
    adimlar: [
      ["Veri Girişi > Günlük Faaliyet'te 1. satıra ORNEK IS yazın, aracı, aşamayı ve iş bölümünü (Kaynakçı) seçin.", "Listeyi açınca arama kutusu çıkar. Araç üretime alınmışsa listede görünür.", "veri-girisi--gunluk-faaliyet"],
      ["Yapanlar'dan 3 kişi seçin, kişi başı saate 4 yazın.", "Adam-saat 12 olur.", "veri-girisi--gunluk-faaliyet"],
      ["Günlük Faaliyet Kaydet'e basın.", "\"1 faaliyet kaydedildi, 12 adam-saat işlendi\" yazar.", "veri-girisi--gunluk-faaliyet"],
      ["Üretim > Kapasite Planlama'yı açın.", "Adam-saat özetinde Kaynakçı 12 saat artmıştır. Kişi bazında'ya basınca her kişide 4 saat görünür.", "uretim--kapasite"],
      ["Aynı güne aynı 3 kişiyle ORNEK MESAI adında 6 saatlik ikinci bir iş girin (hafta içi bir günde).", "\"18 adam-saat işlendi, bunun 3 saati fazla mesai\" yazar: herkes 10 saat çalıştı, 1'er saati mesai.", "veri-girisi--gunluk-faaliyet"],
    ],
    temizlik: ["Kayıtlar > Faaliyet Kayıtları'ndan ORNEK IS ve ORNEK MESAI maddelerini silin. Saatler de silinir."],
  },
  {
    id: "toplanti-sesi",
    ad: "Toplantıyı kaydedip karar çıkarma",
    sure: "Kısa",
    amac: "Konuşmadan karara giden yolu görmek.",
    adimlar: [
      ["Veri Girişi > Toplantı Ses Kaydı'nda no: ORNEK-SES-1 yazın, onay kutusunu işaretleyip Toplantı kaydını aç'a basın.", "Kayıt ekranı açılır.", "veri-girisi--toplanti-kaydi"],
      ["Kaydı başlat'a basıp mikrofona izin verin, 20 saniye konuşun, Kaydı bitir'e basın.", "Konuşurken yeşil çubuk oynar. Bitince ses çaları görünür, kendinizi dinleyebilirsiniz.", "veri-girisi--toplanti-kaydi"],
      ["Metne çevir'e basın. Deneme dosyasında ses servisi bağlı değilse sarı kutudan örnek metni getirin.", "Konuşmalar satır satır görünür.", "veri-girisi--toplanti-kaydi"],
      ["Konuşan 1'e bir ad yazın.", "Ad bütün satırlarında değişir.", "veri-girisi--toplanti-kaydi"],
      ["Bir satırda Karar yap'a basın, termin seçip Kararı kaydet'e basın.", "Satır yeşil olur, \"✓ Karar yapıldı\" yazar.", "veri-girisi--toplanti-kaydi"],
      ["Kayıtlar > Toplantı Kararları'nda ORNEK-SES-1 arayın.", "Karar listededir.", "kayitlar--toplanti-kararlari"],
    ],
    temizlik: ["Toplantı Ses Kaydı listesinden ORNEK-SES-1'i silin.", "Kayıtlar > Toplantı Kararları'ndan kararı silin."],
  },
  {
    id: "treyler-yuk",
    ad: "Yükü treylere doğru yerleştirme",
    sure: "Kısa",
    amac: "Yükün yerinin dingil ve king pimi yükünü nasıl değiştirdiğini görmek.",
    adimlar: [
      ["Araçlar > Treyler Yük ve Şasi Analizi'ni açın, Sağlama sekmesinin altından \"Yük öne yığılmış\" senaryosunu yükleyin.", "Üstteki kutu kırmızı olur: Uygun değil.", "araclar--treyler-yuk"],
      ["Yük dağılımı sekmesine basın.", "Çekici arka dingilinde 15.844 kg yazar, sınır 11.500 kg.", "araclar--treyler-yuk"],
      ["Resmin altındaki Kaydır düğmesine basın.", "Yük yaklaşık 2 metre arkaya gider, çekici arka dingili 10.565 kg olur.", "araclar--treyler-yuk"],
      ["Soldan 5 Şasi'ye, sonra en alttaki Şasiyi yeterli hâle getir'e basın.", "Program neyi büyüttüğünü yazar ve üstteki kutu yeşile döner.", "araclar--treyler-yuk"],
    ],
    temizlik: ["Kayıt oluşmaz. 1 Treyler kutusundan tipi yeniden seçince başlangıç değerleri gelir."],
  },
  {
    id: "kaynak-sabitleme",
    ad: "Parçayı çekmeden kaynatma",
    sure: "Kısa",
    amac: "Mengene yerinin ve kaynak seçiminin eğriliği nasıl değiştirdiğini görmek.",
    adimlar: [
      ["Araçlar > Kaynak Çekmesi ve Sabitleme'yi açın, Senaryolar'dan 1. örneği (8 mm sac üstüne dik levha) açın.", "Hiç tutmazsan 3,6 mm, 8 noktadan tutup sökersen 1,3 mm yazar. İzin verilen 3 mm.", "araclar--kaynak-cekme"],
      ["\"4. Sabitleme\"de Ben koyacağım'a, sonra Hepsini kaldır'a basın.", "Sonuç kırmızı olur: UYGUN DEĞİL.", "araclar--kaynak-cekme"],
      ["\"Yerini program bulsun\"a basın, sonra Seçenekleri karşılaştır'a basın.", "Dikişi 2 mm büyütmek eğriliği 3,6 mm'den 4,3 mm'ye çıkarır.", "araclar--kaynak-cekme"],
      ["Senaryolar'dan 2. örneği açın, \"2. Kaynak\"ta dikişleri Elle seç yapıp ağzı X seçin.", "Tutmadan eğrilik 5,7 mm'den 3,2 mm'ye iner.", "araclar--kaynak-cekme"],
      ["Sağlama bölümünü açın.", "Yayımlanmış deney sonuçları ile programın sonuçları yan yana durur.", "araclar--kaynak-cekme"],
    ],
  },
  {
    id: "karar",
    ad: "Karar girme ve takip etme",
    sure: "Kısa",
    amac: "Kararın gecikince nerede göründüğünü öğrenmek.",
    adimlar: [
      ["Veri Girişi > Toplantı Kararı'nda Toplantı No: ORNEK-1, karar: ORNEK KARAR, termin: dünün tarihi yazıp kaydedin.", "\"Karar başarıyla kaydedildi\" mesajı çıkar.", "veri-girisi--toplanti-karari"],
      ["Ana Sayfa'ya bakın.", "Açık Karar ve Geciken Karar 1 artmıştır.", "dashboard"],
      ["Kayıtlar > Toplantı Kararları'nda kararın durumunu Tamamlandı yapın.", "Karar artık açık sayılmaz.", "kayitlar--toplanti-kararlari"],
      ["Ana Sayfa'ya yeniden bakın.", "Geciken Karar 1 azalmıştır, Toplam Karar aynı kalır.", "dashboard"],
    ],
    temizlik: ["Kayıtlar > Toplantı Kararları'ndan ORNEK KARAR'ı silin."],
  },
  {
    id: "excel",
    ad: "Excel dosyası yükleme",
    sure: "Orta",
    amac: "Örnek dosyayla aktarımı güvenle denemek.",
    adimlar: [
      ["Bu senaryonun altındaki \"Örnek Excel'i indir\" düğmesine basın.", "ornek-imalat-takip.xlsx bilgisayarınıza iner."],
      ["Veri Girişi > Excel Aktarımı'nda bu dosyayı seçin.", "Aktarılacak yer kendiliğinden \"İmalat Takip\" olur.", "veri-girisi--excel-aktarimi"],
      ["Önizlemeye bakın.", "2 yeni sipariş ve 3 yeni üretim kaydı görünür.", "veri-girisi--excel-aktarimi"],
      ["Yaz düğmesine basıp onaylayın.", "Önce yedek dosyası iner, sonra kayıtların yazıldığı bildirilir.", "veri-girisi--excel-aktarimi"],
      ["Aynı dosyayı yeniden seçin.", "\"Yazılacak değişiklik yok, her şey güncel\" yazar. Kopya oluşmaz.", "veri-girisi--excel-aktarimi"],
    ],
    temizlik: ["Üretim > Üretim Projeleri'nde 990111'i silin (tek üretimde olan odur).", "Kayıtlar > Müşteri Siparişleri'nde 990101 ve 990111'i silin. 990101'in bekleyen araçları siparişle birlikte silinir."],
  },
];

/** Örnek Excel: İmalat Takip biçiminde, tamamen uydurma satırlar. */
export const ORNEK_EXCEL: (string | number)[][] = [
  ["İş Emri No", "Müşteri Adı", "Ürün Tipi", "Ürün Sipariş Kodu", "Kesinleşmiş Sipariş Tarihi", "Teslim Tarihi", "Takım", "İmalat No", "İmalat Durumu", "Toplam KG", "Ülke"],
  ["ORNEK101", "ORNEK MÜŞTERİ", "Platform", "ORN-1", "01.12.2026", "15.02.2027", 2, "990101-990102", "Projeye Alındı", 2400, "Türkiye"],
  ["ORNEK102", "ORNEK MÜŞTERİ", "Römork", "ORN-2", "03.12.2026", "20.02.2027", 1, "990111", "Üretimde", 1300, "Türkiye"],
];

/** [ekrandaki mesaj veya durum, anlamı, ne yapmalı] */
export const SORUNLAR: [string, string, string][] = [
  ["Mikrofona izin verilmedi", "Tarayıcıda bu site için mikrofon kapalı.", "Adres çubuğundaki kilit simgesine basın, Mikrofon'u İzin ver yapın, Kaydı başlat'a yeniden basın."],
  ["Seste konuşma bulunamadı", "Mikrofon sesi almamış ya da çok uzakta kalmış.", "Kaydı çalardan dinleyin. Ses yoksa Windows'ta doğru mikrofonu seçip yeniden kaydedin."],
  ["Bu siparişin proje siparişi girilmemiş", "Sipariş üretime alınmak istendi ama ikinci adım atlanmış.", "Veri Girişi > Proje Siparişi'nden projeyi girin, sonra Üretime Al'a basın."],
  ["Bu projede 'Satın almaları yapıldı' işaretli değil", "Malzemelerin alındığı işaretlenmemiş.", "Alındıysa İptal deyip işareti verin. Alınmadan başlanacaksa Tamam deyin."],
  ["Bu sipariş numarası başka bir kayıtta zaten var", "Aynı numarayla sipariş girilmiş.", "Kayıtlar > Müşteri Siparişleri'nde numarayı arayın ve o kaydı düzenleyin."],
  ["Bu imalat numaraları başka kayıtta kullanılıyor", "Verilecek araç numaralarından biri başka araçta var.", "Üretim Takip'te numarayı arayın, siparişe boş bir başlangıç numarası verin."],
  ["Kaydın imalat numarası yok. Başlangıç imalat numarasını girin", "Siparişte imalat numarası boş bırakılmış.", "İlk aracın numarasını yazın. Diğerleri sırayla numara alır."],
  ["Toplam KG ile malzeme toplamı tutmuyor", "Yazdığınız toplam, malzemelerin toplamından farklı.", "İptal deyip düzeltin ya da Toplam KG'yi boş bırakın, program toplar."],
  ["Bu siparişin … aracı üretime alınmış", "Üretimi başlamış sipariş silinemez.", "Üretim > Üretim Projeleri'nden araçları silin, sonra siparişi silin."],
  ["Adet … yapılamaz: kayıt üretime alınmış", "Adet, üretime alınmış araç sayısının altına düşürülmek istendi.", "Önce fazla araçların üretim kaydını silin."],
  ["Mail gönderilemedi", "Çoğunlukla Microsoft bağlantısı yoktur veya süresi dolmuştur.", "Sol menüden \"Mail için Microsoft'a bağlan\"a basın, sonra yeniden deneyin."],
  ["Yönetim WhatsApp grup linki bulunamadı", "Adı \"Yönetim\" olan aktif grup yok.", "Ayarlar > WhatsApp Grupları'na \"Yönetim\" adıyla grubu ekleyin."],
  ["Pencere açılamadı, pop-up izni", "Tarayıcı yeni pencereyi engelledi.", "Adres çubuğunun sağındaki simgeden bu siteye izin verin."],
  ["Zorunlu alan eşleşmedi", "Excel'de gereken sütun bulunamadı.", "Kırmızı kenarlı kutudan doğru sütunu seçin. Başlık satırı numarasını da kontrol edin."],
  ["Bu bölüm için yetkiniz bulunmuyor", "Rolünüz bu sayfayı açmıyor.", "Yöneticiden yetki isteyin."],
  ["Aradığım araç Üretim Aşamaları listesinde yok", "Araç henüz üretime alınmamış.", "Üretim > Üretim Takip'te Üretime Al'a basın."],
  ["Müşteri veya ürün tipi listede yok", "Ayarlar'a eklenmemiş ya da pasif.", "Ayarlar'daki listeye ekleyin veya aktif yapın, sonra sayfayı yenileyin."],
  ["Eklediğim kişi başka sayfada görünmüyor", "O sayfa, siz eklemeden önce açılmıştır.", "Sayfayı yenileyin (F5). Kişinin aktif olduğuna bakın."],
  ["Ana sayfadaki kilo yanlış", "Kaynağı müşteri siparişindeki kilodur.", "Kayıtlar > Müşteri Siparişleri'nde siparişi düzenleyin."],
  ["Ana sayfada sipariş görünmüyor", "Yıl veya ay süzmesi açık olabilir, ya da siparişin tarihi boştur.", "Yıl ve ayı Tümü yapın. Siparişin tarihini doldurun."],
];

export const SOZLUK: [string, string][] = [
  ["İş bölümü", "İşi yapan ekip: kaynakçı, boyacı, montajcı gibi. Ayarlar > İş Bölümleri'nden yönetilir."],
  ["Fazla mesai", "Kişi başı günde 9 saatten sonrası. Cumartesi, pazar ve resmi tatilde saatin tamamı. Adam-saatin içindedir, ayrıca eklenmez."],
  ["Adam-saat", "Çalışan kişi sayısı ile kişi başı saatin çarpımı. 3 kişi 4 saat çalışırsa 12 adam-saat."],
  ["Kaynak çekmesi", "Kaynak soğurken büzülür, parçayı eğer. Mengene, ters açı ve az ısı bunu azaltır."],
  ["Ters açı", "Parçayı kaynaktan önce, çekeceği yönün tersine hafif eğmek."],
  ["Müşteri siparişi", "Müşterinin bizden istediği araçlar."],
  ["Proje siparişi", "O araçların projesi ve dışarıya verilen kesim/büküm siparişi."],
  ["İş emri no", "Siparişin iç numarası. STR ile başlar, örnek STR260400."],
  ["İmalat no / Üretim no", "Tek bir aracın numarası, örnek 26500."],
  ["Üretim kaydı", "Bir aracın üretim dosyası. 3 araçlık siparişte 3 tane olur."],
  ["Termin", "Söz verilen teslim tarihi."],
  ["Geciken", "Termini geçmiş, henüz bitmemiş iş."],
  ["Beklemede", "Projesi girilmiş, üretimi başlatılmamış araç."],
  ["Üretime Al", "Aracın üretimini başlatan düğme. Bundan sonra aşama ve saat girilebilir."],
  ["Aşama", "Aracın geçtiği 13 iş adımından biri. Şase kanat montajıyla başlar, sevkle biter."],
  ["Yapılmadı (✗)", "Bu araçta hiç yapılmayacak aşama. Bekleyen iş sayılmaz."],
  ["Kişi-gün", "Bir kişinin çalıştığı bir gün."],
  ["Tedarikçi", "Kesim, büküm veya malzeme aldığımız firma."],
  ["Beyaz yaka / Mavi yaka", "Ofis çalışanı / atölye çalışanı."],
  ["Süzme (filtre)", "Uzun listeyi yazdığınız kelimeye göre kısaltma. Kayıt silinmez, yalnız gizlenir."],
  ["Aktif / Pasif", "Pasif olan, yeni seçimlerde çıkmaz ama geçmiş kayıtlarda durur."],
];

/** En yeni üstte. HER YENİ ÖZELLİKTE buraya bir kayıt ekleyin. [tarih, başlık, maddeler, ilgili sayfa id'leri] */
export const YENILIKLER: [string, string, string[], string[]][] = [
  [
    "2026-12-31",
    "Mailden sipariş ve sac siparişi alma",
    ["Veri Girişi altındaki yeni Mailden Al sekmesi iş emri mailinden siparişi açar.", "Sac siparişi maili kilolarıyla ilgili siparişe bağlanır, imalat numaraları yazılır.", "Mail ile Excel listesi tutmuyorsa kaydetmeden önce uyarır."],
    ["veri-girisi--mailden-al", "kayitlar--musteri-siparisleri", "kayitlar--sac-siparisleri"],
  ],
  [
    "2026-12-31",
    "Listeler daha hızlı açılıyor",
    ["Program sunucusu veritabanının yanına alındı.", "Listeler birbirini beklemeden aynı anda yüklenir.", "Bölümler arasında geçişte sekmeler hemen görünür."],
    ["uretim--takip", "kayitlar--faaliyet-kayitlari", "dashboard"],
  ],
  [
    "2026-12-31",
    "Araç, proje ve ürün tipi başına adam-saat",
    ["Üretim altındaki yeni Araç Adam-Saat sekmesi her aracın toplam saatini gösterir.", "Satıra basınca yalnız saat girilmiş işlemler açılır: aşama, iş bölümü, yapanlar ve fazla mesai.", "Proje ve ürün tipinde araç başına ortalama da yazar."],
    ["uretim--arac-adam-saat"],
  ],
  [
    "2026-12-31",
    "Fazla mesai kendiliğinden ayrılıyor",
    ["Kişi başı günde 9 saatten sonrası fazla mesai yazılır. Kişinin o günkü bütün işleri birlikte toplanır.", "Cumartesi, pazar ve resmi tatilde çalışılan saatin tamamı fazla mesaidir. Yarım gün tatilde sınır 4,5 saattir.", "Kapasite Planlama'daki özette Normal saat ve Fazla mesai ayrı sütundur, Excel'inde kişi bazında \"Fazla mesai\" sayfası vardır.", "Günlük Faaliyet, Faaliyet Kayıtları, Üretim Planlama, Üretim İlerlemesi, Üretim Takip, Üretim Projeleri ve Ana Sayfa raporlarında da yazar.", "Önceden girilen saatler de aynı kuralla hesaplandı."],
    ["uretim--kapasite", "veri-girisi--gunluk-faaliyet", "veri-girisi--uretim-ilerlemesi", "uretim--planlama", "kayitlar--faaliyet-kayitlari", "settings--tatiller", "dashboard"],
  ],
  [
    "2026-12-31",
    "İş bölümü bazında adam-saat ve listelerde arama",
    ["Çalışma saati girerken iş bölümü seçilir: kaynakçı, boyacı, montajcı ve diğerleri.", "Bölümler Ayarlar > İş Bölümleri'nden eklenir, adı değiştirilir.", "Kapasite Planlama'daki özet, hangi bölümün kaç saat çalıştığını gösterir.", "Adı listede olmayanlar için yalnız kişi sayısı yazılabilir.", "8 ve daha çok seçenekli bütün listelerde arama kutusu açılır."],
    ["settings--is-bolumleri", "veri-girisi--gunluk-faaliyet", "veri-girisi--uretim-ilerlemesi", "uretim--planlama", "uretim--kapasite"],
  ],
  [
    "2026-12-30",
    "İşi kim, kaç saat yaptı: adam-saat",
    ["Günlük Faaliyet'te araç, aşama, yapanlar ve kişi başı saat seçilir, adam-saat kendiliğinden hesaplanır.", "Aynı alanlar Üretim İlerlemesi ve Üretim Planlama'da da var.", "Kapasite Planlama'da adam-saat iş, aşama ve kişi bazında toplanır, Excel ve PDF alınır.", "Üretim Planlama'daki yüzdesiz giriş artık aracın durumunu geri düşürmez."],
    ["veri-girisi--gunluk-faaliyet", "veri-girisi--uretim-ilerlemesi", "uretim--planlama", "uretim--kapasite", "kayitlar--faaliyet-kayitlari"],
  ],
  [
    "2026-12-30",
    "Araçlar'da tam sayfa PDF, treyler programında Word",
    ["Sağ alttaki Sayfayı PDF indir düğmesi, Araçlar'daki programlarda artık yalnız ekranda görünen kısmı değil programın raporunun tamamını verir.", "Treyler Yük ve Şasi Analizi raporları PDF ve Word dosyası olarak doğrudan iner."],
    ["araclar--treyler-yuk"],
  ],
  [
    "2026-12-30",
    "Treyler Yük ve Şasi Analizi programı",
    ["Araçlar'a eklendi. Yükün king pimine ve dingillere ne kadar bindiğini hesaplar.", "Şasiyi çukur, fren ve virajda 3 boyutlu gösterir; kaynağı ve yük bağlamayı kontrol eder.", "Usta reçetesi, yükleme reçetesi, mühendis raporu ve Excel alınır."],
    ["araclar--treyler-yuk"],
  ],
  [
    "2026-12-29",
    "Toplantı Ses Kaydı ve Firma Ziyareti",
    ["Toplantı kaydedilir ya da ses dosyası yüklenir, konuşmalar yazıya çevrilir.", "Kararlar metinden seçilip Toplantı Kararları'na eklenir.", "Tutanak PDF, Word ve Excel olarak alınır.", "Firma Ziyareti sekmesinin anlatımı kılavuza eklendi."],
    ["veri-girisi--toplanti-kaydi", "veri-girisi--firma-ziyareti"],
  ],
  [
    "2026-12-29",
    "Kaynak Çekmesi ve Sabitleme programı",
    ["Araçlar'a eklendi. Parçayı nereden tutunca çekmeyeceğini resimle gösterir.", "STEP dosyası yüklenir ya da parça ölçüyle kurulur.", "Usta kartı, PDF, Word ve Excel raporu alınır."],
    ["araclar--kaynak-cekme"],
  ],
  [
    "2026-12-29",
    "Program Kullanımı kılavuzu",
    ["Ana sayfaya ve sol menüye Program Kullanımı eklendi.", "Her sayfanın üstünde \"❓ Nasıl kullanılır?\" bağlantısı var.", "Üretim Takip'teki Tamamlandı Yap artık 13 aşamayı da kapatıyor.", "Müşteri siparişi formunda tarih kutularının adı yazıyor.", "Üretime alınmamış sipariş, bekleyen araçlarıyla birlikte silinebiliyor."],
    ["kullanim", "uretim--takip", "veri-girisi--musteri-siparisi", "kayitlar--musteri-siparisleri"],
  ],
  [
    "2026-12-28",
    "Yeni sipariş akışı",
    [
      "Sipariş, proje siparişi girilmeden üretime düşmüyor.",
      "Proje siparişinde projeyi yapan, başlama, bitiş ve süre tutuluyor.",
      "Satın alma tek işaretle takip ediliyor.",
      "Sipariş Akışı sekmesi ve tedarikçi listesi eklendi.",
      "Tatil günleri planlamada görünüyor, tatil mesaisi raporlanıyor.",
      "Üretim Personelleri ve Mail Ayarları, Ayarlar'a taşındı.",
    ],
    ["veri-girisi--proje-siparisi", "kayitlar--siparis-akisi", "settings--tatiller", "uretim--kapasite", "settings--personeller"],
  ],
];
