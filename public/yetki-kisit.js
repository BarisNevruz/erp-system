/* Hesap araçlarında (statik sayfalar) indirme yetkisi olmayan kullanıcı için Excel/PDF/yazdırma düğmelerini kapatır.
   Asıl yetki sunucuda tutulur; bu betik yalnızca arayüzü sadeleştirir. Yetki bilgisi gelene kadar düğmeler gizli kalır. */
(function () {
  var RE = /excel|pdf|yazd[ıi]r|\bcsv\b|\.xls|rapor[ıi]? (indir|al)|indir/i;
  var st = document.createElement("style");
  st.id = "yetki-kisit-css";
  st.textContent = "@media print{body.yetki-yok{display:none!important}}";
  document.head.appendChild(st);
  var izin = null;
  var print0 = window.print;
  function tara() {
    if (izin === true) return;
    var n = document.querySelectorAll("button, a, [role=button], .noprint button");
    for (var i = 0; i < n.length; i++) {
      var e = n[i];
      if (e.getAttribute("data-yk")) continue;
      var t = (e.textContent || "").replace(/\s+/g, " ").trim();
      if (e.hasAttribute("download") || (t && t.length <= 60 && RE.test(t))) {
        e.setAttribute("data-yk", "1");
        e.style.display = "none";
      }
    }
  }
  function uygula() {
    if (izin === true) {
      document.body.classList.remove("yetki-yok");
      window.print = print0;
      document.querySelectorAll("[data-yk]").forEach(function (e) { e.style.display = ""; e.removeAttribute("data-yk"); });
      return;
    }
    document.body.classList.add("yetki-yok");
    window.print = function () {};
    tara();
  }
  function basla() {
    uygula();
    new MutationObserver(function () { if (izin !== true) tara(); }).observe(document.body, { childList: true, subtree: true });
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (s) { izin = !!(s && Array.isArray(s.yetkiler) && s.yetkiler.indexOf("disa_aktar") >= 0); uygula(); })
      .catch(function () { izin = false; uygula(); });
  }
  if (document.body) basla(); else document.addEventListener("DOMContentLoaded", basla);
})();
