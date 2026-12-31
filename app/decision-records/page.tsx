"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";
import KisiSecici from "@/components/KisiSecici";
import { BIRIMLER, TOPLANTI_TURLERI, TOPLANTI_YERLERI, seceneklerle } from "@/lib/listeler";

import { useYetki } from "@/lib/yetki-istemci";
type Decision = {
  id: string;
  meetingNo: string;
  meetingDate: string;
  meetingType: string;
  meetingPlace: string;
  decision: string;
  responsible: string;
  department: string;
  priority: string;
  deadline: string;
  status: string;
  managerNote: string;
  createdAt: string;
};

type MailGroup = {
  id: string;
  group_name: string;
  to_mail: string;
  cc_mail: string;
  active: boolean;
};

type FormState = {
  meetingNo: string;
  meetingDate: string;
  meetingType: string;
  meetingPlace: string;
  decision: string;
  responsible: string;
  department: string;
  priority: string;
  deadline: string;
  status: string;
  managerNote: string;
};

type MailPreview = {
  title: string;
  subject: string;
  bodyHtml: string;
  to: string;
  cc: string;
};

const today = tarihMetni(new Date());

const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split("T")[0];

const emptyForm = (): FormState => ({
  meetingNo: "",
  meetingDate: today,
  meetingType: "Genel Toplantı",
  meetingPlace: "",
  decision: "",
  responsible: "",
  department: "",
  priority: "Normal",
  deadline: "",
  status: "Bekliyor",
  managerNote: "",
});

export default function DecisionRecordsPage() {
  const { var: izin } = useYetki();

  const [records, setRecords] = useState<Decision[]>([]);
  const [mailGroups, setMailGroups] = useState<MailGroup[]>([]);
  const [mailContacts, setMailContacts] = useState<any[]>([]);
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [selectedMailGroup, setSelectedMailGroup] = useState("");

  const [search, setSearch] = useState("");
  const [meetingNoFilter, setMeetingNoFilter] = useState("Tümü");
  const [statusFilter, setStatusFilter] = useState("Tümü");
  const [startDateFilter, setStartDateFilter] = useState(lastWeek);
  const [endDateFilter, setEndDateFilter] = useState(today);

  const [form, setForm] = useState<FormState>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mailPreview, setMailPreview] = useState<MailPreview | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    loadRecords();
    loadMailGroups();
    loadMailContacts();
  }, []);

  async function loadRecords() {
    const { data, error } = await supabase
      .from("meeting_decisions")
      .select("*")
      .order("toplanti_tarihi", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      alert("Veri okuma hatası: " + error.message);
      return;
    }

    const mapped = (data || []).map((r: any) => ({
      id: r.id,
      meetingNo: r.toplanti_no || "",
      meetingDate: r.toplanti_tarihi || "",
      meetingType: r.toplanti_turu || "",
      meetingPlace: r.toplanti_yeri || "",
      decision: r.karar_maddesi || "",
      responsible: r.sorumlu_kisi || "",
      department: r.birim || "",
      priority: r.oncelik || "Normal",
      deadline: r.termin_tarihi || "",
      status: r.durum || "Bekliyor",
      managerNote: r.yonetici_notu || "",
      createdAt: r.created_at || "",
    }));

    setRecords(mapped);
  }

  async function loadMailGroups() {
    const { data, error } = await supabase
      .from("mail_groups")
      .select("*")
      .eq("active", true)
      .order("group_name", { ascending: true });

    if (error) {
      alert("Mail grupları okunamadı: " + error.message);
      return;
    }

    setMailGroups(data || []);

    if (data && data.length > 0) {
      setSelectedMailGroup(data[0].group_name);
    }
  }

  async function loadMailContacts() {
    const { data } = await supabase
      .from("mail_contacts")
      .select("*")
      .eq("active", true)
      .order("name", { ascending: true });

    setMailContacts(data || []);
  }

  function toggleContact(email: string) {
    setSelectedContacts((prev) =>
      prev.includes(email) ? prev.filter((x) => x !== email) : [...prev, email]
    );
  }

  function updateForm(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function getSelectedGroup() {
    return mailGroups.find((g) => g.group_name === selectedMailGroup);
  }

  function isLate(d: Decision) {
    if (!d.deadline) return false;
    if (d.status === "Tamamlandı" || d.status === "İptal") return false;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const deadline = new Date(d.deadline);
    deadline.setHours(0, 0, 0, 0);

    return deadline < now;
  }

  function getLateDays(d: Decision) {
    if (!isLate(d)) return 0;

    const now = new Date();
    const deadline = new Date(d.deadline);

    return Math.floor(
      (now.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  function getStatusClass(status: string, late: boolean) {
    if (late) return "bg-red-100 text-red-700 border-red-300 font-bold";
    if (status === "Tamamlandı")
      return "bg-green-100 text-green-700 border-green-300 font-bold";
    if (status === "Devam Ediyor")
      return "bg-blue-100 text-blue-700 border-blue-300 font-bold";
    if (status === "İptal")
      return "bg-slate-200 text-slate-700 border-slate-300 font-bold";
    return "bg-yellow-100 text-yellow-700 border-yellow-300 font-bold";
  }

  function getPriorityClass(priority: string) {
    if (priority === "Kritik")
      return "bg-red-100 text-red-700 border-red-300 font-bold";
    if (priority === "Yüksek")
      return "bg-orange-100 text-orange-700 border-orange-300 font-bold";
    if (priority === "Normal")
      return "bg-blue-100 text-blue-700 border-blue-300 font-bold";
    if (priority === "Düşük")
      return "bg-slate-100 text-slate-700 border-slate-300 font-bold";
    return "bg-white text-slate-900 border-slate-300";
  }

  function getMailPriorityStyle(priority: string) {
    if (priority === "Kritik")
      return "background:#fee2e2;color:#991b1b;font-weight:bold;";
    if (priority === "Yüksek")
      return "background:#ffedd5;color:#9a3412;font-weight:bold;";
    if (priority === "Normal")
      return "background:#dbeafe;color:#1e40af;font-weight:bold;";
    if (priority === "Düşük")
      return "background:#f1f5f9;color:#334155;font-weight:bold;";
    return "";
  }

  function getMailStatusStyle(status: string, late: boolean) {
    if (late) return "background:#fee2e2;color:#991b1b;font-weight:bold;";
    if (status === "Tamamlandı")
      return "background:#dcfce7;color:#166534;font-weight:bold;";
    if (status === "Devam Ediyor")
      return "background:#dbeafe;color:#1e40af;font-weight:bold;";
    if (status === "İptal")
      return "background:#e2e8f0;color:#334155;font-weight:bold;";
    return "background:#fef9c3;color:#854d0e;font-weight:bold;";
  }

  async function saveDecision() {
    if (!form.meetingNo.trim()) {
      alert("Toplantı no zorunludur.");
      return;
    }

    if (!form.decision.trim()) {
      alert("Karar maddesi boş olamaz.");
      return;
    }

    const payload = {
      toplanti_no: form.meetingNo.trim(),
      toplanti_tarihi: form.meetingDate,
      toplanti_turu: form.meetingType,
      toplanti_yeri: form.meetingPlace,
      karar_maddesi: form.decision,
      sorumlu_kisi: form.responsible,
      birim: form.department,
      oncelik: form.priority,
      termin_tarihi: form.deadline || null,
      durum: form.status,
      yonetici_notu: form.managerNote,
    };

    if (editingId) {
      const { error } = await supabase
        .from("meeting_decisions")
        .update(payload)
        .eq("id", editingId);

      if (error) {
        alert("Güncelleme hatası: " + error.message);
        return;
      }

      alert("Karar güncellendi.");
    } else {
      const { error } = await supabase.from("meeting_decisions").insert(payload);

      if (error) {
        alert("Kayıt hatası: " + error.message);
        return;
      }

      alert("Karar kaydedildi.");
    }

    setForm(emptyForm());
    setEditingId(null);
    setShowForm(false);
    loadRecords();
  }

  function startEdit(r: Decision) {
    setEditingId(r.id);
    setShowForm(true);

    setForm({
      meetingNo: r.meetingNo || "",
      meetingDate: r.meetingDate || today,
      meetingType: r.meetingType || "Genel Toplantı",
      meetingPlace: r.meetingPlace || "",
      decision: r.decision || "",
      responsible: r.responsible || "",
      department: r.department || "",
      priority: r.priority || "Normal",
      deadline: r.deadline || "",
      status: r.status || "Bekliyor",
      managerNote: r.managerNote || "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(false);
  }

  async function updateStatus(id: string, newStatus: string) {
    const { error } = await supabase
      .from("meeting_decisions")
      .update({ durum: newStatus })
      .eq("id", id);

    if (error) {
      alert("Durum güncelleme hatası");
      return;
    }

    loadRecords();
  }

  async function updateManagerNote(id: string, note: string) {
    await supabase
      .from("meeting_decisions")
      .update({ yonetici_notu: note })
      .eq("id", id);

    loadRecords();
  }

  async function deleteRecord(id: string) {
    if (!confirm("Bu karar kaydını silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("meeting_decisions")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Silme hatası");
      return;
    }

    loadRecords();
  }

  const meetingNos = useMemo(() => {
    const unique = Array.from(
      new Set(records.map((r) => r.meetingNo).filter(Boolean))
    );
    return unique.sort((a, b) => b.localeCompare(a, "tr"));
  }, [records]);

  const filteredRecords = records.filter((r) => {
    const recordDate = r.meetingDate || r.createdAt?.split("T")[0] || "";

    const text = `
      ${r.meetingNo}
      ${r.decision}
      ${r.responsible}
      ${r.department}
      ${r.meetingType}
      ${r.meetingPlace}
      ${r.priority}
    `.toLowerCase();

    const searchMatch = text.includes(search.toLowerCase());
    const meetingNoMatch =
      meetingNoFilter === "Tümü" || r.meetingNo === meetingNoFilter;

    let statusMatch = true;

    if (statusFilter === "Geciken") {
      statusMatch = isLate(r);
    } else if (statusFilter !== "Tümü") {
      statusMatch = r.status === statusFilter;
    }

    let dateMatch = true;

    if (startDateFilter) {
      dateMatch = dateMatch && recordDate >= startDateFilter;
    }

    if (endDateFilter) {
      dateMatch = dateMatch && recordDate <= endDateFilter;
    }

    return searchMatch && meetingNoMatch && statusMatch && dateMatch;
  });

  const lateFilteredRecords = filteredRecords.filter((r) => isLate(r));

  function exportExcel() {
    if (filteredRecords.length === 0) {
      alert("Excel'e aktarılacak kayıt yok.");
      return;
    }

    const exportRows = filteredRecords.map((r, i) => ({
      No: i + 1,
      "Toplantı No": r.meetingNo || "",
      Tarih: r.meetingDate || r.createdAt?.split("T")[0] || "",
      "Toplantı Türü": r.meetingType || "",
      "Toplantı Yeri": r.meetingPlace || "",
      Karar: r.decision || "",
      Sorumlu: r.responsible || "",
      Birim: r.department || "",
      Öncelik: r.priority || "",
      Termin: r.deadline || "",
      Gecikme: isLate(r) ? `${getLateDays(r)} gün` : "",
      Durum: isLate(r) ? "Gecikti" : r.status || "",
      "Yönetici Notu": r.managerNote || "",
    }));

    const header = Object.keys(exportRows[0]);
    const csv = [
      header.join(";"),
      ...exportRows.map((row: any) =>
        header
          .map((h) => `"${String(row[h] || "").replace(/"/g, "'")}"`)
          .join(";")
      ),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "toplanti-karar-kayitlari.xls";
    a.click();
    URL.revokeObjectURL(url);
  }

  function prepareAllDecisionMail() {
    const group = getSelectedGroup();

    if (!group?.to_mail) {
      alert("Mail grubu seçilmedi veya mail adresi yok.");
      return;
    }

    if (filteredRecords.length === 0) {
      alert("Mail gönderilecek karar bulunamadı.");
      return;
    }

    const rowsHtml = filteredRecords
      .map((r, i) => {
        const late = isLate(r);

        return `
          <tr>
            <td>${i + 1}</td>
            <td>${r.meetingNo || "-"}</td>
            <td>${r.meetingDate || r.createdAt?.split("T")[0] || "-"}</td>
            <td>${r.decision || "-"}</td>
            <td>${r.responsible || "-"}</td>
            <td>${r.department || "-"}</td>
            <td style="${getMailPriorityStyle(r.priority)}">${
          r.priority || "-"
        }</td>
            <td>${r.deadline || "-"}</td>
            <td style="${getMailStatusStyle(r.status, late)}">${
          late ? "Gecikti" : r.status || "-"
        }</td>
            <td>${r.managerNote || "-"}</td>
          </tr>
        `;
      })
      .join("");

    const bodyHtml = `
      <h2 style="color:#1F4E78">Toplantı Kararları</h2>
      <p><b>Filtre:</b> Toplantı No: ${meetingNoFilter} / Durum: ${statusFilter} / Tarih: ${startDateFilter || "-"} - ${endDateFilter || "-"}</p>
      <table border="1" cellpadding="7" cellspacing="0"
      style="border-collapse:collapse;width:100%;font-family:Arial;font-size:13px">
        <thead>
          <tr style="background:#1F4E78;color:white">
            <th>No</th>
            <th>Toplantı No</th>
            <th>Toplantı Tarihi</th>
            <th>Karar</th>
            <th>Sorumlu</th>
            <th>Birim</th>
            <th>Öncelik</th>
            <th>Termin</th>
            <th>Durum</th>
            <th>Not</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <br/>
      <p>Lütfen toplantı kararları ile ilgili aksiyonları takip ediniz.</p>
    `;

    setMailPreview({
      title: "Toplantı Kararları Mail Önizleme",
      subject: `Toplantı Kararları${
        meetingNoFilter !== "Tümü" ? " - " + meetingNoFilter : ""
      }`,
      bodyHtml,
      to: group.to_mail,
      cc: group.cc_mail || "",
    });
  }

  function prepareLateTaskMail() {
    const group = getSelectedGroup();

    if (!group?.to_mail) {
      alert("Mail grubu seçilmedi veya mail adresi yok.");
      return;
    }

    if (lateFilteredRecords.length === 0) {
      alert("Seçili filtrelerde geciken görev bulunamadı.");
      return;
    }

    const rowsHtml = lateFilteredRecords
      .map(
        (r, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${r.meetingNo || "-"}</td>
            <td>${r.meetingDate || r.createdAt?.split("T")[0] || "-"}</td>
            <td>${r.decision || "-"}</td>
            <td>${r.responsible || "-"}</td>
            <td>${r.department || "-"}</td>
            <td style="${getMailPriorityStyle(r.priority)}">${
          r.priority || "-"
        }</td>
            <td>${r.deadline || "-"}</td>
            <td style="background:#fee2e2;color:#991b1b;font-weight:bold">
              Gecikti - ${getLateDays(r)} gün
            </td>
          </tr>
        `
      )
      .join("");

    const bodyHtml = `
      <h2 style="color:#990000">Geciken Toplantı Kararları</h2>
      <p><b>Filtre:</b> Toplantı No: ${meetingNoFilter} / Tarih: ${startDateFilter || "-"} - ${endDateFilter || "-"}</p>
      <table border="1" cellpadding="7" cellspacing="0"
      style="border-collapse:collapse;width:100%;font-family:Arial;font-size:13px">
        <thead>
          <tr style="background:#1F4E78;color:white">
            <th>No</th>
            <th>Toplantı No</th>
            <th>Toplantı Tarihi</th>
            <th>Karar</th>
            <th>Sorumlu</th>
            <th>Birim</th>
            <th>Öncelik</th>
            <th>Termin</th>
            <th>Gecikme</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <br/>
      <p>Lütfen aksiyon durumlarını güncelleyiniz.</p>
    `;

    setMailPreview({
      title: "Geciken Kararlar Mail Önizleme",
      subject: `Geciken Toplantı Kararları${
        meetingNoFilter !== "Tümü" ? " - " + meetingNoFilter : ""
      }`,
      bodyHtml,
      to: group.to_mail,
      cc: group.cc_mail || "",
    });
  }

  async function sendMailDirect() {
    if (!mailPreview) return;

    const res = await fetch("/api/send-mail", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to:
          selectedContacts.length > 0
            ? selectedContacts.join(";")
            : mailPreview.to,
        cc: mailPreview.cc,
        subject: mailPreview.subject,
        body: mailPreview.bodyHtml,
      }),
    });

    const result = await res.json();

    if (!res.ok) {
      alert(result.error || "Mail gönderilemedi.");
      return;
    }

    alert("Mail başarıyla gönderildi.");
    setMailPreview(null);
  }

  async function sendWhatsappAll() {
    if (filteredRecords.length === 0) {
      alert("WhatsApp gönderilecek karar bulunamadı.");
      return;
    }

    const text = filteredRecords
      .map(
        (r, i) =>
          `${i + 1}) Toplantı No: ${r.meetingNo || "-"}\nTarih: ${
            r.meetingDate || r.createdAt?.split("T")[0] || "-"
          }\nKarar: ${r.decision || "-"}\nSorumlu: ${
            r.responsible || "-"
          }\nBirim: ${r.department || "-"}\nÖncelik: ${
            r.priority || "-"
          }\nTermin: ${r.deadline || "-"}\nDurum: ${
            isLate(r) ? "Gecikti" : r.status || "-"
          }`
      )
      .join("\n\n");

    await navigator.clipboard.writeText("TOPLANTI KARARLARI\n\n" + text);

    alert("Kararlar panoya kopyalandı. WhatsApp açılınca mesaj alanına yapıştır.");
    window.open("https://web.whatsapp.com/", "_blank");
  }

  async function sendWhatsappLate() {
    if (lateFilteredRecords.length === 0) {
      alert("Seçili filtrelerde geciken karar bulunamadı.");
      return;
    }

    const text = lateFilteredRecords
      .map(
        (r, i) =>
          `${i + 1}) Toplantı No: ${r.meetingNo || "-"}\nTarih: ${
            r.meetingDate || r.createdAt?.split("T")[0] || "-"
          }\nKarar: ${r.decision || "-"}\nSorumlu: ${
            r.responsible || "-"
          }\nBirim: ${r.department || "-"}\nÖncelik: ${
            r.priority || "-"
          }\nTermin: ${r.deadline || "-"}\nGecikme: ${getLateDays(r)} gün`
      )
      .join("\n\n");

    await navigator.clipboard.writeText("GECİKEN TOPLANTI KARARLARI\n\n" + text);

    alert("Geciken kararlar panoya kopyalandı. WhatsApp açılınca mesaj alanına yapıştır.");
    window.open("https://web.whatsapp.com/", "_blank");
  }

  function createPdfReport() {
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text("Baris Nevruz - Toplanti Karar Raporu", 14, 18);

    autoTable(doc, {
      startY: 30,
      head: [
        [
          "No",
          "Toplanti No",
          "Tarih",
          "Karar",
          "Sorumlu",
          "Birim",
          "Termin",
          "Durum",
        ],
      ],
      body: filteredRecords.map((r, i) => [
        i + 1,
        r.meetingNo,
        r.meetingDate || r.createdAt?.split("T")[0] || "-",
        r.decision,
        r.responsible,
        r.department,
        r.deadline,
        isLate(r) ? "Gecikti" : r.status,
      ]),
    });

    doc.save("toplanti_karar_raporu.pdf");
  }

  function setQuickDate(type: string) {
    const now = new Date();

    if (type === "all") {
      setStartDateFilter("");
      setEndDateFilter("");
      return;
    }

    if (type === "week") {
      const start = new Date(now);
      start.setDate(now.getDate() - 7);
      setStartDateFilter(start.toISOString().split("T")[0]);
      setEndDateFilter(today);
      return;
    }

    if (type === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDateFilter(start.toISOString().split("T")[0]);
      setEndDateFilter(today);
      return;
    }

    if (type === "last15") {
      const start = new Date(now);
      start.setDate(now.getDate() - 15);
      setStartDateFilter(start.toISOString().split("T")[0]);
      setEndDateFilter(today);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 min-w-0 p-4 overflow-x-hidden">
        <div data-yaz="karar_yaz" className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4 text-slate-900">
          <h1 className="text-2xl font-bold text-slate-900">Karar Kayıtları</h1>
          <p className="text-slate-500 mt-1 text-sm">
            Toplantı no ve tarih filtresine göre kararları süzebilir, sadece seçili kararları mail/WhatsApp gönderebilirsiniz.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4 text-slate-900">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">
              {editingId ? "Karar Düzenle" : "Yeni Karar Ekle"}
            </h2>

            <button
              onClick={() => {
                if (showForm) {
                  cancelEdit();
                } else {
                  setShowForm(true);
                }
              }}
              className="bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold px-4 py-2"
            >
              {showForm ? "Formu Kapat" : "+ Yeni Karar"}
            </button>
          </div>

          {showForm && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mt-4">
                <input
                  value={form.meetingNo}
                  onChange={(e) => updateForm("meetingNo", e.target.value)}
                  placeholder="Toplantı No"
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                />

                <input
                  type="date"
                  value={form.meetingDate}
                  onChange={(e) => updateForm("meetingDate", e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                />

                <select
                  value={form.meetingType}
                  onChange={(e) => updateForm("meetingType", e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                >
                  <option value="">Toplantı Türü seçiniz</option>
                  {seceneklerle(TOPLANTI_TURLERI, form.meetingType).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>

                <select
                  value={form.meetingPlace}
                  onChange={(e) => updateForm("meetingPlace", e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                >
                  <option value="">Toplantı Yeri seçiniz</option>
                  {seceneklerle(TOPLANTI_YERLERI, form.meetingPlace).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>

                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => updateForm("deadline", e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                />

                <div className="-mt-2">
                  <KisiSecici
                    value={form.responsible}
                    onChange={(v) => updateForm("responsible", v)}
                    placeholder="Sorumlu kişi seçiniz"
                  />
                </div>

                <select
                  value={form.department}
                  onChange={(e) => updateForm("department", e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2"
                >
                  <option value="">Birim seçiniz</option>
                  {seceneklerle(BIRIMLER, form.department).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>

                <select
                  value={form.priority}
                  onChange={(e) => updateForm("priority", e.target.value)}
                  className={`border rounded-xl px-3 py-2 ${getPriorityClass(
                    form.priority
                  )}`}
                >
                  <option>Düşük</option>
                  <option>Normal</option>
                  <option>Yüksek</option>
                  <option>Kritik</option>
                </select>

                <select
                  value={form.status}
                  onChange={(e) => updateForm("status", e.target.value)}
                  className={`border rounded-xl px-3 py-2 ${getStatusClass(
                    form.status,
                    false
                  )}`}
                >
                  <option>Bekliyor</option>
                  <option>Devam Ediyor</option>
                  <option>Tamamlandı</option>
                  <option>İptal</option>
                </select>

                <button data-yaz="karar_yaz"
                  onClick={saveDecision}
                  className="bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold px-4 py-2"
                >
                  {editingId ? "Güncelle" : "Kaydet"}
                </button>

                <textarea
                  value={form.decision}
                  onChange={(e) => updateForm("decision", e.target.value)}
                  placeholder="Karar Maddesi"
                  rows={2}
                  className="md:col-span-3 bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 min-h-[58px]"
                />

                <textarea
                  value={form.managerNote}
                  onChange={(e) => updateForm("managerNote", e.target.value)}
                  placeholder="Yönetici Notu"
                  rows={2}
                  className="md:col-span-2 bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 min-h-[58px]"
                />
              </div>

              {editingId && (
                <button data-yaz="karar_yaz"
                  onClick={cancelEdit}
                  className="mt-3 bg-slate-500 hover:bg-slate-600 text-white rounded-xl font-semibold px-5 py-2"
                >
                  Vazgeç
                </button>
              )}
            </>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ara..."
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              />

              <select
                value={meetingNoFilter}
                onChange={(e) => setMeetingNoFilter(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              >
                <option>Tümü</option>
                {meetingNos.map((no) => (
                  <option key={no}>{no}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              >
                <option>Tümü</option>
                <option>Bekliyor</option>
                <option>Devam Ediyor</option>
                <option>Tamamlandı</option>
                <option>İptal</option>
                <option>Geciken</option>
              </select>

              <select
                value={selectedMailGroup}
                onChange={(e) => setSelectedMailGroup(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              >
                {mailGroups.length === 0 && <option>Mail grubu yok</option>}
                {mailGroups.map((g) => (
                  <option key={g.id} value={g.group_name}>
                    {g.group_name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              />

              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 w-full"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={() => setQuickDate("week")} className="bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-xl font-semibold px-3 py-2 text-sm">
                Son 7 Gün
              </button>
              <button onClick={() => setQuickDate("last15")} className="bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-xl font-semibold px-3 py-2 text-sm">
                Son 15 Gün
              </button>
              <button onClick={() => setQuickDate("month")} className="bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-xl font-semibold px-3 py-2 text-sm">
                Bu Ay
              </button>
              <button onClick={() => setQuickDate("all")} className="bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-xl font-semibold px-3 py-2 text-sm">
                Tüm Kayıtlar
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={loadRecords} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Yenile
              </button>
              <button data-yaz="disa_aktar" onClick={createPdfReport} className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                PDF
              </button>
              <button data-yaz="disa_aktar" onClick={exportExcel} className="bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Excel
              </button>
              <button data-yaz="mail_gonder" onClick={prepareAllDecisionMail} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Karar Mail
              </button>
              <button data-yaz="mail_gonder" onClick={prepareLateTaskMail} className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Geciken Mail
              </button>
              <button data-yaz="kisi_gor" onClick={sendWhatsappAll} className="bg-green-700 hover:bg-green-800 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Karar WhatsApp
              </button>
              <button data-yaz="kisi_gor" onClick={sendWhatsappLate} className="bg-lime-700 hover:bg-lime-800 text-white rounded-xl font-semibold px-4 py-2 text-sm">
                Geciken WhatsApp
              </button>
            </div>
          </div>

          <div className="mt-4 text-sm text-slate-600">
            Gösterilen kayıt: <b>{filteredRecords.length}</b> / Geciken:{" "}
            <b className="text-red-700">{lateFilteredRecords.length}</b>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full table-fixed border border-slate-300 text-sm min-w-[1200px]">
              <colgroup>
                <col style={{ width: "5%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "26%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "7%" }} />
                <col style={{ width: "7%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "8%" }} />
              </colgroup>

              <thead className="bg-slate-800 text-white">
                <tr>
                  <th className="border border-slate-300 p-2">No</th>
                  <th className="border border-slate-300 p-2">Toplantı No</th>
                  <th className="border border-slate-300 p-2">Tarih</th>
                  <th className="border border-slate-300 p-2">Karar</th>
                  <th className="border border-slate-300 p-2">Sorumlu</th>
                  <th className="border border-slate-300 p-2">Birim</th>
                  <th className="border border-slate-300 p-2">Öncelik</th>
                  <th className="border border-slate-300 p-2">Termin</th>
                  <th className="border border-slate-300 p-2">Gecikme</th>
                  <th className="border border-slate-300 p-2">Durum</th>
                  <th className="border border-slate-300 p-2">Not</th>
                  <th className="border border-slate-300 p-2">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map((r, i) => {
                  const lateStatus = isLate(r);

                  return (
                    <tr key={r.id} className={lateStatus ? "bg-red-50" : "bg-white"}>
                      <td className="border border-slate-300 p-2 text-center font-bold">
                        {i + 1}
                      </td>

                      <td className="border border-slate-300 p-2 text-center font-bold">
                        {r.meetingNo || "-"}
                      </td>

                      <td className="border border-slate-300 p-2 text-center whitespace-nowrap">
                        {r.meetingDate || r.createdAt?.split("T")[0] || "-"}
                      </td>

                      <td className="border border-slate-300 p-2 align-top">
                        <div
                          style={{
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                            lineHeight: "1.25rem",
                          }}
                          title={r.decision}
                        >
                          {r.decision}
                        </div>
                      </td>

                      <td className="border border-slate-300 p-2 align-top whitespace-normal break-words leading-5">
                        {r.responsible || "-"}
                      </td>

                      <td className="border border-slate-300 p-2 align-top whitespace-normal break-words leading-5">
                        {r.department || "-"}
                      </td>

                      <td className="border border-slate-300 p-2 text-center">
                        <span className={`inline-block border rounded-lg px-2 py-1 text-xs ${getPriorityClass(r.priority)}`}>
                          {r.priority}
                        </span>
                      </td>

                      <td className="border border-slate-300 p-2 text-center whitespace-nowrap">
                        {r.deadline || "-"}
                      </td>

                      <td className="border border-slate-300 p-2 font-bold text-red-700 text-center">
                        {lateStatus ? `${getLateDays(r)} gün` : "-"}
                      </td>

                      <td className="border border-slate-300 p-2">
                        <select
                          value={r.status}
                          disabled={!izin("karar_yaz")}
                          onChange={(e) => updateStatus(r.id, e.target.value)}
                          className={`w-full border rounded-lg px-1 py-1 text-xs ${getStatusClass(r.status, lateStatus)}`}
                        >
                          <option>Bekliyor</option>
                          <option>Devam Ediyor</option>
                          <option>Tamamlandı</option>
                          <option>İptal</option>
                        </select>
                      </td>

                      <td className="border border-slate-300 p-2 align-top">
                        <textarea
                          defaultValue={r.managerNote || ""}
                          readOnly={!izin("karar_yaz")}
                          onBlur={(e) => { if (izin("karar_yaz")) updateManagerNote(r.id, e.target.value); }}
                          rows={2}
                          className="bg-white border border-slate-300 text-slate-900 rounded-lg px-2 py-1 w-full min-w-0 text-xs resize-none"
                        />
                      </td>

                      <td className="border border-slate-300 p-2 text-center">
                        <div className="flex flex-col gap-1 items-center justify-center">
                          <button data-yaz="karar_yaz"
                            onClick={() => startEdit(r)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded-lg text-xs w-full"
                          >
                            Düzenle
                          </button>

                          <button data-yaz="karar_yaz"
                            onClick={() => deleteRecord(r.id)}
                            className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded-lg text-xs w-full"
                          >
                            Sil
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={12} className="border border-slate-300 p-6 text-center text-slate-500">
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {mailPreview && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-6">
            <div className="bg-white rounded-2xl shadow-xl max-w-5xl w-full max-h-[90vh] overflow-auto p-6 text-slate-900">
              <h2 className="text-2xl font-bold mb-4">{mailPreview.title}</h2>

              <div className="grid grid-cols-1 gap-3 mb-4">
                <input
                  value={mailPreview.to}
                  onChange={(e) =>
                    setMailPreview({ ...mailPreview, to: e.target.value })
                  }
                  className="border border-slate-300 rounded-xl px-4 py-3"
                  placeholder="TO"
                />

                <div className="border border-slate-300 rounded-xl p-3 max-h-48 overflow-auto">
                  <p className="font-bold mb-2">Kayıtlı Mail Adresleri</p>

                  {mailContacts.map((c) => (
                    <label key={c.id} className="flex gap-2 items-center mb-2">
                      <input
                        type="checkbox"
                        checked={selectedContacts.includes(c.email)}
                        onChange={() => toggleContact(c.email)}
                      />
                      <span>
                        {c.name} - {c.email}
                      </span>
                    </label>
                  ))}

                  {mailContacts.length === 0 && (
                    <p className="text-slate-500">Kayıtlı mail adresi yok.</p>
                  )}
                </div>

                <input
                  value={mailPreview.cc}
                  onChange={(e) =>
                    setMailPreview({ ...mailPreview, cc: e.target.value })
                  }
                  className="border border-slate-300 rounded-xl px-4 py-3"
                  placeholder="CC"
                />

                <input
                  value={mailPreview.subject}
                  onChange={(e) =>
                    setMailPreview({ ...mailPreview, subject: e.target.value })
                  }
                  className="border border-slate-300 rounded-xl px-4 py-3"
                  placeholder="Konu"
                />
              </div>

              <div
                className="border border-slate-300 rounded-xl p-4 bg-slate-50 mb-5"
                dangerouslySetInnerHTML={{ __html: mailPreview.bodyHtml }}
              />

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setMailPreview(null)}
                  className="bg-slate-500 hover:bg-slate-600 text-white rounded-xl px-6 py-3 font-semibold"
                >
                  Vazgeç
                </button>

                <button data-yaz="mail_gonder"
                  onClick={sendMailDirect}
                  className="bg-blue-700 hover:bg-blue-800 text-white rounded-xl px-6 py-3 font-semibold"
                >
                  Maili Gönder
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}