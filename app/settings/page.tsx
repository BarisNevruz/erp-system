"use client";

import YakaIsareti from "@/components/YakaIsareti";
import YakaSekmeleri from "@/components/YakaSekmeleri";
import type { YakaFiltre } from "@/lib/kisi";
import Sidebar from "@/components/Sidebar";
import SifreBelirle from "@/components/SifreBelirle";
import YetkiDuzenle from "@/components/YetkiDuzenle";
import { useEffect, useState } from "react";
import { useYetki } from "@/lib/yetki-istemci";
import { HAZIR_TATILLER, tatilleriGetir, type Tatil } from "@/lib/takvim";
import { GomuluContext } from "@/components/GomuluContext";
import YardimBaglantisi from "@/components/YardimBaglantisi";
import ProductionWorkersPage from "@/app/production-workers/page";
import MailSettingsPage from "@/app/mail-settings/page";
import { isKollariGetir, type IsKolu } from "@/lib/is-kollari";
import { supabase } from "@/lib/supabase";

const POSTA_GRUPLARI = [
  "Yönetim",
  "Üretim",
  "Kalite",
  "Proje",
  "Satınalma",
  "Planlama",
  "Sevkiyat",
  "Dış Ticaret",
  "Depo",
];

const SEKMELER: { id: string; ad: string; simge: string; kisi?: boolean }[] = [
  { id: "musteri", ad: "Müşteri Listesi", simge: "👥" },
  { id: "urun-tipleri", ad: "Ürün Tipleri", simge: "📦" },
  { id: "kullanicilar", ad: "Kullanıcılar ve Yetkiler", simge: "🔐" },
  { id: "kisiler", ad: "Kişi Listesi", simge: "🧑‍🔧" },
  { id: "personeller", ad: "Üretim Personelleri", simge: "👷", kisi: true },
  { id: "is-bolumleri", ad: "İş Bölümleri", simge: "🛠️" },
  { id: "tedarikciler", ad: "Tedarikçiler", simge: "🚚" },
  { id: "mail-ayarlari", ad: "Mail Ayarları", simge: "📧", kisi: true },
  { id: "mail-gruplari", ad: "Mail Grupları", simge: "✉️" },
  { id: "tatiller", ad: "Resmi Tatiller", simge: "📅" },
  { id: "whatsapp-gruplari", ad: "WhatsApp Grupları", simge: "💬" },
  { id: "whatsapp-kisileri", ad: "WhatsApp Kişileri", simge: "📱" },
];

const ROLLER = ["Yönetici", "Mühendis", "Operatör", "Kalite", "Görüntüleyici"];

type CustomerItem = {
  id: string;
  name: string;
  active: boolean;
};

type ProductTypeItem = {
  id: string;
  name: string;
  active: boolean;
};

type UserProfile = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  active: boolean;
  yetkiler?: unknown;
};

type Person = {
  id: string;
  name: string;
  department: string;
  active: boolean;
  beyaz: boolean;
  mavi: boolean;
};

type ProductionWorkerRow = {
  id: string;
  full_name: string | null;
  name: string | null;
  department: string | null;
  active: boolean | null;
  beyaz_yaka?: boolean | null;
  mavi_yaka?: boolean | null;
};

type StoredPerson = {
  name?: string;
  department?: string;
  active?: boolean;
};

type MailGroup = {
  id: number;
  groupName: string;
  toMail: string;
  ccMail: string;
  active: boolean;
};



type WhatsAppGroup = {
  id: number | string;
  groupName: string;
  link: string;
  active: boolean;
};

type WhatsAppContact = {
  id: number | string;
  name: string;
  phone: string;
  active: boolean;
};

export default function SettingsPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [productTypes, setProductTypes] = useState<ProductTypeItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [productTypeName, setProductTypeName] = useState("");
  const [editCustomer, setEditCustomer] = useState<CustomerItem | null>(null);
  const [editProductType, setEditProductType] =
    useState<ProductTypeItem | null>(null);

  const [people, setPeople] = useState<Person[]>([]);
  const [mailGroups, setMailGroups] = useState<MailGroup[]>([]);
  const [holidays, setHolidays] = useState<Tatil[]>([]);
  const [yarimGun, setYarimGun] = useState(false);
  const [tedarikciler, setTedarikciler] = useState<CustomerItem[]>([]);
  const [tedarikciAdi, setTedarikciAdi] = useState("");
  const [isKollari, setIsKollari] = useState<IsKolu[]>([]);
  const [isKoluAdi, setIsKoluAdi] = useState("");
  // Yönetici olmayan ama kişileri görebilen kullanıcı yalnız kişi ve mail sekmelerini görür.
  const { hazir, var: izin } = useYetki();
  const yonetici = izin("kullanici_yonet");
  const sekmeler = SEKMELER.filter((t) => yonetici || t.kisi);
  const [whatsappGroups, setWhatsappGroups] = useState<WhatsAppGroup[]>([]);
  const [whatsappContacts, setWhatsappContacts] = useState<WhatsAppContact[]>(
    [],
  );
  const [users, setUsers] = useState<UserProfile[]>([]);

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [yeniBeyaz, setYeniBeyaz] = useState(false);
  const [yeniMavi, setYeniMavi] = useState(false);
  const [yakaFiltre, setYakaFiltre] = useState<YakaFiltre>("tumu");

  const [groupName, setGroupName] = useState("Yönetim");
  const [toMail, setToMail] = useState("");
  const [ccMail, setCcMail] = useState("");

  const [holidayDate, setHolidayDate] = useState("");
  const [holidayDesc, setHolidayDesc] = useState("");

  const [waGroupName, setWaGroupName] = useState("Yönetim");
  const [waLink, setWaLink] = useState("");

  const [waContactName, setWaContactName] = useState("");
  const [waContactPhone, setWaContactPhone] = useState("");

  const [userEmail, setUserEmail] = useState("");
  const [userFullName, setUserFullName] = useState("");
  const [userRole, setUserRole] = useState("Operatör");

  const [editPerson, setEditPerson] = useState<Person | null>(null);
  const [editMailGroup, setEditMailGroup] = useState<MailGroup | null>(null);

  // Seçili sekme adres çubuğundaki #anahtar ile tutulur; sayfa yenilense veya bağlantı paylaşılsa aynı sekme açılır.
  const [sekme, setSekme] = useState<string>(SEKMELER[0].id);
  useEffect(() => {
    const oku = () => {
      const h = window.location.hash.replace("#", "");
      if (SEKMELER.some((t) => t.id === h)) setSekme(h);
    };
    oku();
    window.addEventListener("hashchange", oku);
    return () => window.removeEventListener("hashchange", oku);
  }, []);
  function sekmeSec(id: string) {
    if (id === "kisiler") void loadPeople(); // Üretim Personelleri sekmesinde yapılan değişiklik burada da görünsün
    setSekme(id);
    if (window.location.hash !== "#" + id) window.history.replaceState(null, "", "#" + id);
  }

  useEffect(() => {
    if (!hazir) return;
    if (!yonetici) {
      setSekme((s) => (SEKMELER.some((t) => t.id === s && t.kisi) ? s : "personeller"));
      return;
    }
    void tarayicidakileriTasi().then(() => {
      loadMailGroups();
      loadHolidays();
    });
    loadTedarikciler();
    loadIsKollari();
    loadPeople();
    loadUsers();
    loadCustomers();
    loadProductTypes();
    loadWhatsAppGroups();
    loadWhatsAppContacts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazir, yonetici]);

  // Eskiden yalnız bu tarayıcıda duran mail grupları ve tatiller ortak veritabanına bir kez taşınır.
  async function tarayicidakileriTasi() {
    const oku = (k: string): any[] => {
      try {
        const v = JSON.parse(localStorage.getItem(k) || "[]");
        return Array.isArray(v) ? v : [];
      } catch {
        return [];
      }
    };
    const eskiT = oku("erp_holidays").filter((h) => h.date && h.description);
    if (eskiT.length) {
      const { veri, hata } = await tatilleriGetir();
      if (hata) return;
      const var_ = new Set(veri.map((t) => t.tarih));
      const yeni = [...new Map(eskiT.map((h) => [h.date, h])).values()].filter((h) => !var_.has(h.date));
      const { error } = yeni.length ? await supabase.from("resmi_tatiller").insert(yeni.map((h) => ({ tarih: h.date, aciklama: h.description, yarim_gun: false }))) : { error: null };
      if (error) return alert("Bu bilgisayardaki tatiller taşınamadı: " + error.message);
      localStorage.removeItem("erp_holidays");
    }
    const eskiG = oku("erp_mail_groups").filter((g) => g.groupName && g.toMail);
    if (eskiG.length) {
      const { data, error: e1 } = await supabase.from("mail_groups").select("group_name, to_mail");
      if (e1) return;
      const var_ = new Set((data || []).map((g: any) => g.group_name + "|" + g.to_mail));
      const yeni = eskiG.filter((g) => !var_.has(g.groupName + "|" + g.toMail));
      const { error } = yeni.length ? await supabase.from("mail_groups").insert(yeni.map((g) => ({ group_name: g.groupName, to_mail: g.toMail, cc_mail: g.ccMail || "", active: true }))) : { error: null };
      if (error) return alert("Bu bilgisayardaki mail grupları taşınamadı: " + error.message);
      localStorage.removeItem("erp_mail_groups");
    }
  }

  async function loadHolidays() {
    const { veri, hata } = await tatilleriGetir();
    if (hata) alert("Tatiller alınamadı: " + hata);
    setHolidays(veri);
  }

  async function loadMailGroups() {
    const { data, error } = await supabase.from("mail_groups").select("*").order("group_name", { ascending: true });
    if (error) return alert("Mail grupları alınamadı: " + error.message);
    setMailGroups((data || []).map((g: any) => ({ id: g.id, groupName: g.group_name, toMail: g.to_mail, ccMail: g.cc_mail || "", active: g.active })));
  }

  async function loadIsKollari() {
    const { veri, hata } = await isKollariGetir();
    if (hata) return alert("İş bölümleri alınamadı: " + hata);
    setIsKollari(veri);
  }
  const isKoluVar = (ad: string, haric = "") => isKollari.some((x) => x.id !== haric && x.name.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"));
  async function addIsKolu() {
    const ad = isKoluAdi.trim();
    if (!ad) return alert("İş bölümü adı zorunludur.");
    if (isKoluVar(ad)) return alert("Bu iş bölümü zaten kayıtlı.");
    const { error } = await supabase.from("is_kollari").insert({ name: ad, active: true });
    if (error) return alert("İş bölümü eklenemedi: " + error.message);
    setIsKoluAdi("");
    loadIsKollari();
  }
  async function renameIsKolu(x: IsKolu) {
    const ad = prompt("Yeni ad (eski kayıtlarda da değişir):", x.name)?.trim();
    if (!ad || ad === x.name) return;
    if (isKoluVar(ad, x.id)) return alert("Bu iş bölümü zaten kayıtlı.");
    const { error } = await supabase.from("is_kollari").update({ name: ad }).eq("id", x.id);
    if (error) alert("İş bölümü güncellenemedi: " + error.message);
    loadIsKollari();
  }
  async function toggleIsKolu(x: IsKolu) {
    const { error } = await supabase.from("is_kollari").update({ active: x.active === false }).eq("id", x.id);
    if (error) alert("İş bölümü güncellenemedi: " + error.message);
    loadIsKollari();
  }
  async function deleteIsKolu(x: IsKolu) {
    if (!confirm(`${x.name} silinsin mi?`)) return;
    const { error } = await supabase.from("is_kollari").delete().eq("id", x.id);
    if (error) alert(/foreign key|violates/i.test(error.message) ? "Bu iş bölümüyle girilmiş çalışma kaydı var, silinemez. Pasif Yap derseniz yeni kayıtlarda görünmez." : "İş bölümü silinemedi: " + error.message);
    loadIsKollari();
  }

  async function loadTedarikciler() {
    const { data, error } = await supabase.from("tedarikciler").select("*").order("name", { ascending: true });
    if (error) return alert("Tedarikçiler alınamadı: " + error.message);
    setTedarikciler(data || []);
  }
  async function addTedarikci() {
    const ad = tedarikciAdi.trim();
    if (!ad) return alert("Tedarikçi adı zorunludur.");
    if (tedarikciler.some((t) => t.name.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"))) return alert("Bu tedarikçi zaten kayıtlı.");
    const { error } = await supabase.from("tedarikciler").insert({ name: ad, active: true });
    if (error) return alert("Tedarikçi eklenemedi: " + error.message);
    setTedarikciAdi("");
    loadTedarikciler();
  }
  async function toggleTedarikci(t: CustomerItem) {
    const { error } = await supabase.from("tedarikciler").update({ active: !t.active }).eq("id", t.id);
    if (error) alert("Tedarikçi güncellenemedi: " + error.message);
    loadTedarikciler();
  }

  function mapProductionWorkers(rows: ProductionWorkerRow[]): Person[] {
    return rows.map((worker) => ({
      id: worker.id,
      name: worker.full_name || worker.name || "İsimsiz personel",
      department: worker.department || "",
      active: worker.active !== false,
      beyaz: !!worker.beyaz_yaka,
      mavi: !!worker.mavi_yaka,
    }));
  }

  async function loadPeople() {
    try {
      const { data, error } = await supabase
        .from("production_workers")
        .select("id, full_name, name, department, active, beyaz_yaka, mavi_yaka")
        .order("full_name", { ascending: true });

      if (error) throw error;

      let workers = (data || []) as ProductionWorkerRow[];
      const storedPeopleRaw = localStorage.getItem("erp_people");

      if (storedPeopleRaw) {
        let storedPeople: StoredPerson[] = [];

        try {
          const parsed = JSON.parse(storedPeopleRaw);
          storedPeople = Array.isArray(parsed) ? parsed : [];
        } catch {
          localStorage.removeItem("erp_people");
        }

        const existingNames = new Set(
          workers.map((worker) =>
            (worker.full_name || worker.name || "")
              .trim()
              .toLocaleLowerCase("tr-TR"),
          ),
        );

        const peopleToMigrate = Array.from(
          new Map(
            storedPeople
              .filter((person) => person.name?.trim())
              .filter(
                (person) =>
                  !existingNames.has(
                    person.name!.trim().toLocaleLowerCase("tr-TR"),
                  ),
              )
              .map((person) => {
                const personName = person.name!.trim();

                return [
                  personName.toLocaleLowerCase("tr-TR"),
                  {
                    full_name: personName,
                    name: personName,
                    department: person.department?.trim() || "",
                    active: person.active !== false,
                  },
                ] as const;
              }),
          ).values(),
        );

        if (peopleToMigrate.length > 0) {
          const { error: migrationError } = await supabase
            .from("production_workers")
            .insert(peopleToMigrate);

          if (migrationError) throw migrationError;

          const { data: refreshedData, error: refreshError } = await supabase
            .from("production_workers")
            .select("id, full_name, name, department, active, beyaz_yaka, mavi_yaka")
            .order("full_name", { ascending: true });

          if (refreshError) throw refreshError;
          workers = (refreshedData || []) as ProductionWorkerRow[];
        }

        localStorage.removeItem("erp_people");
      }

      setPeople(mapProductionWorkers(workers));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("Kişi listesi alınamadı: " + message);
    }
  }

  async function loadCustomers() {
    const { data, error } = await supabase
      .from("customer_list")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      alert("Müşteri listesi alınamadı: " + error.message);
      return;
    }

    setCustomers(data || []);
  }

  async function addCustomer() {
    if (!customerName.trim()) {
      alert("Müşteri adı zorunludur.");
      return;
    }

    const { error } = await supabase.from("customer_list").insert({
      name: customerName.trim(),
      active: true,
    });

    if (error) {
      alert("Müşteri ekleme hatası: " + error.message);
      return;
    }

    setCustomerName("");
    loadCustomers();
  }

  async function updateCustomer() {
    if (!editCustomer) return;

    const { error } = await supabase
      .from("customer_list")
      .update({
        name: editCustomer.name,
        active: editCustomer.active,
      })
      .eq("id", editCustomer.id);

    if (error) {
      alert("Müşteri güncelleme hatası: " + error.message);
      return;
    }

    setEditCustomer(null);
    loadCustomers();
  }

  async function deleteCustomer(id: string) {
    if (!confirm("Bu müşteriyi silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("customer_list")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Müşteri silme hatası: " + error.message);
      return;
    }

    loadCustomers();
  }

  async function loadProductTypes() {
    const { data, error } = await supabase
      .from("product_types")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      alert("Ürün tipleri alınamadı: " + error.message);
      return;
    }

    setProductTypes(data || []);
  }

  async function addProductType() {
    if (!productTypeName.trim()) {
      alert("Ürün tipi zorunludur.");
      return;
    }

    const { error } = await supabase.from("product_types").insert({
      name: productTypeName.trim(),
      active: true,
    });

    if (error) {
      alert("Ürün tipi ekleme hatası: " + error.message);
      return;
    }

    setProductTypeName("");
    loadProductTypes();
  }

  async function updateProductType() {
    if (!editProductType) return;

    const { error } = await supabase
      .from("product_types")
      .update({
        name: editProductType.name,
        active: editProductType.active,
      })
      .eq("id", editProductType.id);

    if (error) {
      alert("Ürün tipi güncelleme hatası: " + error.message);
      return;
    }

    setEditProductType(null);
    loadProductTypes();
  }

  async function deleteProductType(id: string) {
    if (!confirm("Bu ürün tipini silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("product_types")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Ürün tipi silme hatası: " + error.message);
      return;
    }

    loadProductTypes();
  }

  async function loadUsers() {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true });

    if (error) {
      alert("Kullanıcılar alınamadı: " + error.message);
      return;
    }

    setUsers(data || []);
  }

  async function addUser() {
    if (!userEmail || !userFullName || !userRole) {
      alert("Ad soyad, e-posta ve rol zorunludur.");
      return;
    }

    const { error } = await supabase.from("profiles").insert([
      {
        email: userEmail.trim().toLowerCase(),
        full_name: userFullName,
        role: userRole,
        active: true,
      },
    ]);

    if (error) {
      alert("Kullanıcı ekleme hatası: " + error.message);
      return;
    }

    setUserEmail("");
    setUserFullName("");
    setUserRole("Operatör");
    loadUsers();
  }

  // Sistemde en az bir aktif Yönetici kalmalı; aksi halde kimse kullanıcı yönetemez.
  function sonYoneticiMi(id: number) {
    const hedef = users.find((u) => u.id === id);
    if (!hedef || !hedef.active || hedef.role !== "Yönetici") return false;
    return users.filter((u) => u.id !== id && u.active && u.role === "Yönetici").length === 0;
  }

  async function updateUserRole(id: number, role: string) {
    if (role !== "Yönetici" && sonYoneticiMi(id)) {
      alert("Son aktif Yönetici'nin rolü değiştirilemez. Önce başka bir Yönetici atayın.");
      loadUsers();
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", id);

    if (error) {
      alert("Rol güncelleme hatası: " + error.message);
      return;
    }

    loadUsers();
  }

  async function toggleUserActive(id: number, active: boolean) {
    if (active && sonYoneticiMi(id)) {
      alert("Son aktif Yönetici pasif yapılamaz. Önce başka bir Yönetici atayın.");
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ active: !active })
      .eq("id", id);

    if (error) {
      alert("Durum güncelleme hatası: " + error.message);
      return;
    }

    loadUsers();
  }

  async function deleteMailGroup(id: number) {
    if (!confirm("Bu mail grubunu silmek istiyor musunuz?")) return;
    const { error } = await supabase.from("mail_groups").delete().eq("id", id);
    if (error) alert("Mail grubu silinemedi: " + error.message);
    loadMailGroups();
  }

  async function deleteHoliday(id: string) {
    if (!confirm("Bu tatili silmek istiyor musunuz?")) return;
    const { error } = await supabase.from("resmi_tatiller").delete().eq("id", id);
    if (error) alert("Tatil silinemedi: " + error.message);
    loadHolidays();
  }

  async function hazirTatilleriEkle(yil: number) {
    const var_ = new Set(holidays.map((h) => h.tarih));
    const yeni = HAZIR_TATILLER[yil].filter(([t]) => !var_.has(t));
    if (!yeni.length) return alert(`${yil} resmi tatilleri zaten listede.`);
    const { error } = await supabase.from("resmi_tatiller").insert(yeni.map(([tarih, aciklama, yarim]) => ({ tarih, aciklama, yarim_gun: !!yarim })));
    if (error) return alert("Tatiller eklenemedi: " + error.message);
    loadHolidays();
  }

  async function addPerson() {
    const personName = name.trim();
    const personDepartment = department.trim();

    if (!personName || !personDepartment) {
      alert("Kişi adı ve birim zorunludur.");
      return;
    }

    if (
      people.some(
        (person) =>
          person.name.trim().toLocaleLowerCase("tr-TR") ===
          personName.toLocaleLowerCase("tr-TR"),
      )
    ) {
      alert("Bu kişi zaten kayıtlı.");
      return;
    }

    const { error } = await supabase.from("production_workers").insert({
      full_name: personName,
      name: personName,
      department: personDepartment,
      active: true,
      beyaz_yaka: yeniBeyaz,
      mavi_yaka: yeniMavi,
    });

    if (error) {
      alert("Kişi ekleme hatası: " + error.message);
      return;
    }

    setName("");
    setDepartment("");
    setYeniBeyaz(false);
    setYeniMavi(false);
    await loadPeople();
  }

  async function addMailGroup() {
    if (!groupName || !toMail) {
      alert("Mail grubu ve TO mail zorunludur.");
      return;
    }

    const { error } = await supabase.from("mail_groups").insert({ group_name: groupName, to_mail: toMail.trim(), cc_mail: ccMail.trim(), active: true });
    if (error) return alert("Mail grubu eklenemedi: " + error.message);
    loadMailGroups();

    setGroupName("Yönetim");
    setToMail("");
    setCcMail("");
  }

  async function addHoliday() {
    if (!holidayDate || !holidayDesc) {
      alert("Tatil tarihi ve açıklama zorunludur.");
      return;
    }

    if (holidays.some((h) => h.tarih === holidayDate)) return alert("Bu tarih zaten tatil listesinde.");
    const { error } = await supabase.from("resmi_tatiller").insert({ tarih: holidayDate, aciklama: holidayDesc.trim(), yarim_gun: yarimGun });
    if (error) return alert("Tatil eklenemedi: " + error.message);
    setYarimGun(false);
    loadHolidays();

    setHolidayDate("");
    setHolidayDesc("");
  }

  async function loadWhatsAppGroups() {
    try {
      const { data, error } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, link, active")
        .order("group_name", { ascending: true });

      if (error) throw error;

      setWhatsappGroups(
        (data ?? []).map((item: any) => ({
          id: item.id,
          groupName: item.group_name,
          link: item.link,
          active: item.active,
        })),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp grup listesi alınamadı: " + message);
    }
  }

  async function loadWhatsAppContacts() {
    try {
      const { data, error } = await supabase
        .from("whatsapp_contacts")
        .select("id, name, phone, active")
        .order("name", { ascending: true });

      if (error) throw error;

      setWhatsappContacts(data ?? []);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp kişi listesi alınamadı: " + message);
    }
  }

  async function addWhatsAppGroup() {
    if (!waGroupName.trim() || !waLink.trim()) {
      alert("WhatsApp grup adı ve link zorunludur.");
      return;
    }

    try {
      const { error } = await supabase.from("whatsapp_groups").insert({
        group_name: waGroupName.trim(),
        link: waLink.trim(),
        active: true,
      });

      if (error) throw error;

      setWaGroupName("Yönetim");
      setWaLink("");
      await loadWhatsAppGroups();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp grubu eklenemedi: " + message);
    }
  }

  async function deleteWhatsAppGroup(id: number | string) {
    if (!confirm("Bu WhatsApp grubunu silmek istiyor musunuz?")) return;

    try {
      const { error } = await supabase
        .from("whatsapp_groups")
        .delete()
        .eq("id", id);

      if (error) throw error;
      await loadWhatsAppGroups();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp grubu silinemedi: " + message);
    }
  }

  async function addWhatsAppContact() {
    if (!waContactName.trim() || !waContactPhone.trim()) {
      alert("İsim ve telefon numarası zorunludur.");
      return;
    }

    const cleanPhone = waContactPhone.replace(/\D/g, "");

    if (!cleanPhone) {
      alert("Geçerli bir telefon numarası giriniz.");
      return;
    }

    try {
      const { error } = await supabase.from("whatsapp_contacts").insert({
        name: waContactName.trim(),
        phone: cleanPhone,
        active: true,
      });

      if (error) throw error;

      setWaContactName("");
      setWaContactPhone("");
      await loadWhatsAppContacts();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp kişisi eklenemedi: " + message);
    }
  }

  async function deleteWhatsAppContact(id: number | string) {
    if (!confirm("Bu WhatsApp kişisini silmek istiyor musunuz?")) return;

    try {
      const { error } = await supabase
        .from("whatsapp_contacts")
        .delete()
        .eq("id", id);

      if (error) throw error;
      await loadWhatsAppContacts();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      alert("WhatsApp kişisi silinemedi: " + message);
    }
  }

  async function updatePerson() {
    if (!editPerson) return;

    const personName = editPerson.name.trim();
    const personDepartment = editPerson.department.trim();

    if (!personName || !personDepartment) {
      alert("Kişi adı ve birim zorunludur.");
      return;
    }

    const { error } = await supabase
      .from("production_workers")
      .update({
        full_name: personName,
        name: personName,
        department: personDepartment,
        active: editPerson.active,
        beyaz_yaka: editPerson.beyaz,
        mavi_yaka: editPerson.mavi,
      })
      .eq("id", editPerson.id);

    if (error) {
      alert("Kişi güncelleme hatası: " + error.message);
      return;
    }

    setEditPerson(null);
    await loadPeople();
  }

  async function togglePersonYaka(p: Person, tur: "beyaz" | "mavi") {
    const yeni = !p[tur];
    setPeople((l) => l.map((x) => (x.id === p.id ? { ...x, [tur]: yeni } : x)));
    const { error } = await supabase
      .from("production_workers")
      .update(tur === "beyaz" ? { beyaz_yaka: yeni } : { mavi_yaka: yeni })
      .eq("id", p.id);
    if (error) {
      alert("Yaka bilgisi kaydedilemedi: " + error.message);
      await loadPeople();
    }
  }

  async function togglePersonActive(id: string, active: boolean) {
    const { error } = await supabase
      .from("production_workers")
      .update({ active: !active })
      .eq("id", id);

    if (error) {
      alert("Kişi durumu güncellenemedi: " + error.message);
      return;
    }

    await loadPeople();
  }

  async function updateMailGroup() {
    if (!editMailGroup) return;
    const { error } = await supabase.from("mail_groups").update({ group_name: editMailGroup.groupName, to_mail: editMailGroup.toMail, cc_mail: editMailGroup.ccMail }).eq("id", editMailGroup.id);
    if (error) return alert("Mail grubu güncellenemedi: " + error.message);
    loadMailGroups();
    setEditMailGroup(null);
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-8 overflow-x-hidden">
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-8 mb-6 text-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold">Ayarlar</h1>
            <YardimBaglantisi id={`settings--${sekme}`} />
          </div>
          <p className="text-slate-600 mt-2">
            Sistem kullanıcıları, müşteri listesi, ürün tipleri, WhatsApp, mail
            ve genel ayarlar.
          </p>
        </div>

        <div
          role="tablist"
          className="md:sticky top-0 z-30 -mx-2 px-2 py-2 mb-5 bg-slate-100 flex flex-wrap gap-1 border-b border-slate-300"
          data-tf-skip="1"
          data-tf-noprint="1"
        >
          {sekmeler.map((t) => (
            <a
              key={t.id}
              href={"#" + t.id}
              role="tab"
              aria-selected={sekme === t.id}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                sekmeSec(t.id);
              }}
              className={`keep-size whitespace-nowrap px-4 py-2 text-sm rounded-t-lg border-b-2 transition ${
                sekme === t.id
                  ? "border-blue-600 text-blue-700 font-semibold bg-white"
                  : "border-transparent text-slate-700 hover:text-slate-900 hover:bg-white/70"
              }`}
            >
              <span className="mr-1.5">{t.simge}</span>
              {t.ad}
            </a>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6">
          <Panel title="Müşteri Listesi" id="musteri" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Müşteri adı"
                className="input"
              />
              <button onClick={addCustomer} className="btn-blue">
                Müşteri Ekle
              </button>
              <button onClick={loadCustomers} className="btn-green">
                Yenile
              </button>
            </div>

            <Table headers={["Müşteri", "Durum", "İşlem"]}>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="td">{c.name}</td>
                  <td className="td text-center">
                    {c.active ? "Aktif" : "Pasif"}
                  </td>
                  <td className="td text-center">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setEditCustomer(c)}
                        className="btn-blue"
                      >
                        Düzenle
                      </button>
                      <button
                        onClick={() => deleteCustomer(c.id)}
                        className="btn-red"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Ürün Tipleri" id="urun-tipleri" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input
                value={productTypeName}
                onChange={(e) => setProductTypeName(e.target.value)}
                placeholder="Ürün tipi"
                className="input"
              />
              <button onClick={addProductType} className="btn-blue">
                Ürün Tipi Ekle
              </button>
              <button onClick={loadProductTypes} className="btn-green">
                Yenile
              </button>
            </div>

            <Table headers={["Ürün Tipi", "Durum", "İşlem"]}>
              {productTypes.map((p) => (
                <tr key={p.id}>
                  <td className="td">{p.name}</td>
                  <td className="td text-center">
                    {p.active ? "Aktif" : "Pasif"}
                  </td>
                  <td className="td text-center">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setEditProductType(p)}
                        className="btn-blue"
                      >
                        Düzenle
                      </button>
                      <button
                        onClick={() => deleteProductType(p.id)}
                        className="btn-red"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Kullanıcı Yönetimi" id="kullanicilar" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <input
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                placeholder="Ad Soyad"
                className="input"
              />
              <input
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="E-posta"
                className="input"
              />

              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value)}
                className="input"
              >
                {ROLLER.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>

              <button onClick={addUser} className="btn-blue">
                Kullanıcı Ekle
              </button>
            </div>

            <Table headers={["Ad Soyad", "E-posta", "Rol", "Durum", "İşlem"]}>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="td">{u.full_name}</td>
                  <td className="td">{u.email}</td>
                  <td className="td">
                    <select
                      value={u.role}
                      onChange={(e) => updateUserRole(u.id, e.target.value)}
                      className="input"
                    >
                      {ROLLER.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="td text-center">
                    {u.active ? "Aktif" : "Pasif"}
                  </td>
                  <td className="td text-center">
                    <button
                      onClick={() => toggleUserActive(u.id, u.active)}
                      className={u.active ? "btn-red" : "btn-green"}
                    >
                      {u.active ? "Pasif Yap" : "Aktif Yap"}
                    </button>
                  </td>
                </tr>
              ))}
            </Table>

            <SifreBelirle users={users} />

            <YetkiDuzenle users={users} onSaved={loadUsers} />
          </Panel>

          <Panel title="Kişi Listesi" id="kisiler" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Kişi adı"
                className="input"
              />
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Birim"
                className="input"
              />
              <YakaIsareti
                beyaz={yeniBeyaz}
                mavi={yeniMavi}
                onChange={(b, m) => {
                  setYeniBeyaz(b);
                  setYeniMavi(m);
                }}
              />
              <button onClick={addPerson} className="btn-blue md:col-span-3">
                Ekle
              </button>
            </div>

            <div className="mb-3">
              <YakaSekmeleri
                deger={yakaFiltre}
                onChange={setYakaFiltre}
                sayilar={{
                  tumu: people.length,
                  beyaz: people.filter((p) => p.beyaz).length,
                  mavi: people.filter((p) => p.mavi).length,
                }}
              />
            </div>

            <Table headers={["Kişi", "Birim", "Beyaz yaka", "Mavi yaka", "Durum", "İşlem"]} sayfa>
              {people
                .filter((p) => (yakaFiltre === "beyaz" ? p.beyaz : yakaFiltre === "mavi" ? p.mavi : true))
                .map((p) => (
                <tr key={p.id}>
                  <td className="td">{p.name}</td>
                  <td className="td">{p.department}</td>
                  <td className="td text-center">
                    <input
                      type="checkbox"
                      className="h-5 w-5 cursor-pointer accent-blue-600"
                      checked={p.beyaz}
                      onChange={() => togglePersonYaka(p, "beyaz")}
                      aria-label={`${p.name} beyaz yaka`}
                    />
                  </td>
                  <td className="td text-center">
                    <input
                      type="checkbox"
                      className="h-5 w-5 cursor-pointer accent-blue-600"
                      checked={p.mavi}
                      onChange={() => togglePersonYaka(p, "mavi")}
                      aria-label={`${p.name} mavi yaka`}
                    />
                  </td>
                  <td className="td text-center">
                    {p.active ? "Aktif" : "Pasif"}
                  </td>
                  <td className="td text-center">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setEditPerson(p)}
                        className="btn-blue"
                      >
                        Düzenle
                      </button>
                      <button
                        onClick={() => togglePersonActive(p.id, p.active)}
                        className={p.active ? "btn-red" : "btn-green"}
                      >
                        {p.active ? "Pasif Yap" : "Aktif Yap"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          {(sekme === "personeller" || sekme === "mail-ayarlari") && (
            <GomuluContext.Provider value={true}>
              <div className="-m-2">{sekme === "personeller" ? <ProductionWorkersPage /> : <MailSettingsPage />}</div>
            </GomuluContext.Provider>
          )}

          <Panel title="İş Bölümleri" id="is-bolumleri" aktif={sekme}>
            <p className="text-slate-600 mb-3">Çalışma saati girerken seçilen bölümler. Eklediğiniz bölüm Günlük Faaliyet, Üretim İlerlemesi, Üretim Planlama ve Kapasite Planlama&apos;da görünür.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input value={isKoluAdi} onChange={(e) => setIsKoluAdi(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void addIsKolu(); }} placeholder="İş bölümü adı (örnek: Kaynakçı)" className="input" />
              <button onClick={addIsKolu} className="btn-blue">İş Bölümü Ekle</button>
            </div>
            <Table headers={["İş bölümü", "Durum", "İşlem"]}>
              {isKollari.map((x) => (
                <tr key={x.id}>
                  <td className="td">{x.name}</td>
                  <td className="td text-center">{x.active !== false ? "Aktif" : "Pasif"}</td>
                  <td className="td text-center">
                    <div className="flex gap-2 justify-center">
                      <button onClick={() => renameIsKolu(x)} className="btn-blue">Adını Değiştir</button>
                      <button onClick={() => toggleIsKolu(x)} className={x.active !== false ? "btn-red" : "btn-green"}>{x.active !== false ? "Pasif Yap" : "Aktif Yap"}</button>
                      <button onClick={() => deleteIsKolu(x)} className="btn-red">Sil</button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Tedarikçiler" id="tedarikciler" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input value={tedarikciAdi} onChange={(e) => setTedarikciAdi(e.target.value)} placeholder="Tedarikçi adı (kesim, büküm, malzeme)" className="input" />
              <button onClick={addTedarikci} className="btn-blue">Tedarikçi Ekle</button>
            </div>
            <Table headers={["Tedarikçi", "Durum", "İşlem"]}>
              {tedarikciler.map((t) => (
                <tr key={t.id}>
                  <td className="td">{t.name}</td>
                  <td className="td text-center">{t.active ? "Aktif" : "Pasif"}</td>
                  <td className="td text-center">
                    <button onClick={() => toggleTedarikci(t)} className={t.active ? "btn-red" : "btn-green"}>{t.active ? "Pasif Yap" : "Aktif Yap"}</button>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Mail Grupları" id="mail-gruplari" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <select
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="input"
              >
                {POSTA_GRUPLARI.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>

              <input
                value={toMail}
                onChange={(e) => setToMail(e.target.value)}
                placeholder="TO Mail"
                className="input"
              />
              <input
                value={ccMail}
                onChange={(e) => setCcMail(e.target.value)}
                placeholder="CC Mail"
                className="input"
              />
              <button onClick={addMailGroup} className="btn-blue">
                Ekle
              </button>
            </div>

            <Table headers={["Grup", "TO", "CC", "İşlem"]}>
              {mailGroups.map((g) => (
                <tr key={g.id}>
                  <td className="td">{g.groupName}</td>
                  <td className="td">{g.toMail}</td>
                  <td className="td">{g.ccMail}</td>
                  <td className="td text-center">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setEditMailGroup(g)}
                        className="btn-blue"
                      >
                        Düzenle
                      </button>
                      <button
                        onClick={() => deleteMailGroup(g.id)}
                        className="btn-red"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Resmi Tatiller" id="tatiller" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input
                type="date"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
                className="input"
              />
              <input
                value={holidayDesc}
                onChange={(e) => setHolidayDesc(e.target.value)}
                placeholder="Açıklama"
                className="input"
              />
              <button onClick={addHoliday} className="btn-blue">
                Ekle
              </button>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={yarimGun} onChange={(e) => setYarimGun(e.target.checked)} /> Yarım gün (arife)
              </label>
              {Object.keys(HAZIR_TATILLER).map((y) => (
                <button key={y} onClick={() => hazirTatilleriEkle(Number(y))} className="btn-green">
                  {y} resmi tatillerini ekle
                </button>
              ))}
            </div>
            <p className="text-sm text-slate-600 mb-3">Bu tatiller Üretim Planlama ve Kapasite Planlama takvimlerinde görünür. Cumartesi ve pazar kendiliğinden tatil sayılır, eklemeniz gerekmez.</p>

            <Table headers={["Tarih", "Açıklama", "İşlem"]}>
              {[...holidays].reverse().map((h) => (
                <tr key={h.id}>
                  <td className="td">{h.tarih}</td>
                  <td className="td">{h.aciklama}{h.yarim_gun ? " (yarım gün, 13.00'ten sonra)" : ""}</td>
                  <td className="td text-center">
                    <button
                      onClick={() => deleteHoliday(h.id)}
                      className="btn-red"
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="WhatsApp Grupları" id="whatsapp-gruplari" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <select
                value={waGroupName}
                onChange={(e) => setWaGroupName(e.target.value)}
                className="input"
              >
                {POSTA_GRUPLARI.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>

              <input
                value={waLink}
                onChange={(e) => setWaLink(e.target.value)}
                placeholder="WhatsApp grup linki"
                className="input"
              />
              <button onClick={addWhatsAppGroup} className="btn-blue">
                Ekle
              </button>
            </div>

            <Table headers={["Grup", "Link", "İşlem"]}>
              {whatsappGroups.map((w) => (
                <tr key={w.id}>
                  <td className="td">{w.groupName}</td>
                  <td className="td">{w.link ? "Var" : "Yok"}</td>
                  <td className="td text-center">
                    <button
                      onClick={() => deleteWhatsAppGroup(w.id)}
                      className="btn-red"
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="WhatsApp Kişileri / Telefon Numaraları" id="whatsapp-kisileri" aktif={sekme}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <input
                value={waContactName}
                onChange={(e) => setWaContactName(e.target.value)}
                placeholder="İsim"
                className="input"
              />
              <input
                value={waContactPhone}
                onChange={(e) => setWaContactPhone(e.target.value)}
                placeholder="905321234567"
                className="input"
              />
              <button onClick={addWhatsAppContact} className="btn-blue">
                Ekle
              </button>
            </div>

            <Table headers={["İsim", "Telefon", "Durum", "İşlem"]}>
              {whatsappContacts.map((c) => (
                <tr key={c.id}>
                  <td className="td">{c.name}</td>
                  <td className="td">{c.phone}</td>
                  <td className="td text-center">
                    {c.active ? "Aktif" : "Pasif"}
                  </td>
                  <td className="td text-center">
                    <button
                      onClick={() => deleteWhatsAppContact(c.id)}
                      className="btn-red"
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
        </div>

        {editCustomer && (
          <Modal title="Müşteri Düzenle">
            <input
              value={editCustomer.name}
              onChange={(e) =>
                setEditCustomer({ ...editCustomer, name: e.target.value })
              }
              className="input"
              placeholder="Müşteri adı"
            />

            <select
              value={editCustomer.active ? "Aktif" : "Pasif"}
              onChange={(e) =>
                setEditCustomer({
                  ...editCustomer,
                  active: e.target.value === "Aktif",
                })
              }
              className="input mt-3"
            >
              <option>Aktif</option>
              <option>Pasif</option>
            </select>

            <ModalButtons
              onCancel={() => setEditCustomer(null)}
              onSave={updateCustomer}
            />
          </Modal>
        )}

        {editProductType && (
          <Modal title="Ürün Tipi Düzenle">
            <input
              value={editProductType.name}
              onChange={(e) =>
                setEditProductType({ ...editProductType, name: e.target.value })
              }
              className="input"
              placeholder="Ürün tipi"
            />

            <select
              value={editProductType.active ? "Aktif" : "Pasif"}
              onChange={(e) =>
                setEditProductType({
                  ...editProductType,
                  active: e.target.value === "Aktif",
                })
              }
              className="input mt-3"
            >
              <option>Aktif</option>
              <option>Pasif</option>
            </select>

            <ModalButtons
              onCancel={() => setEditProductType(null)}
              onSave={updateProductType}
            />
          </Modal>
        )}

        {editPerson && (
          <Modal title="Kişi Düzenle">
            <input
              value={editPerson.name}
              onChange={(e) =>
                setEditPerson({ ...editPerson, name: e.target.value })
              }
              className="input"
              placeholder="Kişi adı"
            />
            <input
              value={editPerson.department}
              onChange={(e) =>
                setEditPerson({ ...editPerson, department: e.target.value })
              }
              className="input mt-3"
              placeholder="Birim"
            />
            <YakaIsareti
              className="mt-3"
              beyaz={editPerson.beyaz}
              mavi={editPerson.mavi}
              onChange={(b, m) => setEditPerson({ ...editPerson, beyaz: b, mavi: m })}
            />
            <select
              value={editPerson.active ? "Aktif" : "Pasif"}
              onChange={(e) =>
                setEditPerson({
                  ...editPerson,
                  active: e.target.value === "Aktif",
                })
              }
              className="input mt-3"
            >
              <option>Aktif</option>
              <option>Pasif</option>
            </select>
            <ModalButtons
              onCancel={() => setEditPerson(null)}
              onSave={updatePerson}
            />
          </Modal>
        )}

        {editMailGroup && (
          <Modal title="Mail Grubu Düzenle">
            <select
              value={editMailGroup.groupName}
              onChange={(e) =>
                setEditMailGroup({
                  ...editMailGroup,
                  groupName: e.target.value,
                })
              }
              className="input"
            >
              {POSTA_GRUPLARI.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <input
              value={editMailGroup.toMail}
              onChange={(e) =>
                setEditMailGroup({ ...editMailGroup, toMail: e.target.value })
              }
              className="input mt-3"
              placeholder="TO Mail"
            />
            <input
              value={editMailGroup.ccMail}
              onChange={(e) =>
                setEditMailGroup({ ...editMailGroup, ccMail: e.target.value })
              }
              className="input mt-3"
              placeholder="CC Mail"
            />
            <ModalButtons
              onCancel={() => setEditMailGroup(null)}
              onSave={updateMailGroup}
            />
          </Modal>
        )}
      </section>
    </main>
  );
}

function Panel({ title, children, id, aktif }: any) {
  return (
    <div
      hidden={id !== aktif}
      className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 text-slate-900"
    >
      <h2 className="text-xl font-bold mb-4 text-slate-900">{title}</h2>
      {children}
    </div>
  );
}

function Table({ headers, children, sayfa }: any) {
  return (
    <div className="overflow-x-auto">
      <table {...(sayfa ? { "data-tf-page": "15" } : {})} className="w-full border border-slate-300 text-sm text-slate-900">
        <thead className="bg-slate-800 text-white">
          <tr>
            {headers.map((h: string) => (
              <th key={h} className="border border-slate-300 p-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Modal({ title, children }: any) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
      <div className="bg-white rounded-2xl p-6 w-full max-w-xl text-slate-900">
        <h2 className="text-2xl font-bold mb-5">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function ModalButtons({ onCancel, onSave }: any) {
  return (
    <div className="flex justify-end gap-3 mt-6">
      <button
        onClick={onCancel}
        className="bg-slate-200 hover:bg-slate-300 text-slate-900 px-5 py-3 rounded-xl"
      >
        Vazgeç
      </button>

      <button onClick={onSave} className="btn-blue">
        Güncelle
      </button>
    </div>
  );
}
