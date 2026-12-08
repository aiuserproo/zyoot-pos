/* برنامج زيوت · بيانات آخر إصدار
 *
 * المصادر بالترتيب، وما بيتكتبش أي رقم إصدار في الكود:
 *   1) latest.json من ريلز المستودع (المصدر الرسمي للتحديثات)
 *   2) GitHub Releases API (نفس الريلز، وبيوفر حجم الملفات)
 *   3) نسخة محفوظة في المستودع بيحدّثها GitHub Action كل ساعة
 *   4) لو الكل فشل: الزرار بيروح لصفحة الريلز، ومن غير أي رقم إصدار
 */
(function () {
  "use strict";

  var FEED = "https://github.com/aiuserproo/cpc-pos-releases/releases/latest/download/latest.json";
  var API = "https://api.github.com/repos/aiuserproo/cpc-pos-releases/releases/latest";
  var SNAPSHOT = "data/release.json";
  var RELEASES_PAGE = "https://github.com/aiuserproo/cpc-pos-releases/releases/latest";

  var CACHE_KEY = "zyoot.release.v1";
  var CACHE_TTL = 10 * 60 * 1000;
  var SNAPSHOT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
  var TIMEOUT = 8000;

  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
                "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var el = {
    dl: document.getElementById("dl"),
    verChip: document.getElementById("verChip"),
    ver: document.getElementById("ver"),
    facts: document.getElementById("facts"),
    msiRow: document.getElementById("msiRow"),
    msi: document.getElementById("msi"),
    msiSize: document.getElementById("msiSize"),
    notes: document.getElementById("notes"),
    notesVer: document.getElementById("notesVer"),
    notesBody: document.getElementById("notesBody")
  };

  function fetchJSON(url) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT) : null;
    return fetch(url, {
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error(url + " -> " + res.status);
      return res.json();
    }).then(function (data) {
      if (timer) clearTimeout(timer);
      return data;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  /* ---- تطبيع كل مصدر لشكل واحد ---- */

  function fromFeed(j) {
    var p = (j && j.platforms && j.platforms["windows-x86_64"]) || {};
    if (!j || !j.version || !p.url) throw new Error("feed: شكل غير متوقع");
    return {
      version: String(j.version).replace(/^v/i, ""),
      url: p.url,
      notes: cleanNotes(j.notes || ""),
      published: j.pub_date || null
    };
  }

  function fromApi(j) {
    var assets = (j && j.assets) || [];
    var setup = null, msi = null, i;
    for (i = 0; i < assets.length; i++) {
      if (/setup\.exe$/i.test(assets[i].name)) setup = assets[i];
      else if (/\.msi$/i.test(assets[i].name)) msi = assets[i];
    }
    if (!j || !j.tag_name || !setup) throw new Error("api: مفيش ملف تثبيت");
    return {
      version: String(j.tag_name).replace(/^v/i, ""),
      url: setup.browser_download_url,
      size: setup.size,
      msi: msi ? msi.browser_download_url : null,
      msiSize: msi ? msi.size : null,
      notes: cleanNotes(j.body || ""),
      published: j.published_at || null
    };
  }

  function fromSnapshot(j) {
    if (!j || !j.version || !j.url) throw new Error("snapshot: شكل غير متوقع");
    if (j.generated_at) {
      var age = Date.now() - Date.parse(j.generated_at);
      if (!isNaN(age) && age > SNAPSHOT_MAX_AGE) throw new Error("snapshot: قديم");
    }
    return {
      version: String(j.version).replace(/^v/i, ""),
      url: j.url,
      size: j.size || null,
      msi: j.msi || null,
      msiSize: j.msiSize || null,
      notes: j.notes || "",
      published: j.published || null
    };
  }

  function cleanNotes(text) {
    return String(text)
      .replace(/^\s*تحديث جديد\s*[:：]\s*/, "")
      .replace(/^#{1,6}\s*/gm, "")
      .replace(/\*\*|__|`/g, "")
      .replace(/^\s*[-*]\s+/gm, "· ")
      .replace(/\r/g, "")
      .trim();
  }

  /* ---- تنسيق ---- */

  function formatSize(bytes) {
    if (!bytes || isNaN(bytes)) return null;
    var mb = bytes / 1048576;
    if (mb >= 1) return mb.toFixed(2).replace(/\.00$/, "") + " ميجابايت";
    return Math.round(bytes / 1024) + " كيلوبايت";
  }

  function formatDate(iso) {
    if (!iso) return null;
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }

  /* ---- العرض ---- */

  function show(node, on) {
    if (node) node.hidden = !on;
  }

  function render(data) {
    if (!data || !data.version) return;

    if (el.dl) {
      el.dl.href = data.url || RELEASES_PAGE;
      el.dl.setAttribute("rel", "noopener");
    }
    if (el.ver) el.ver.textContent = data.version;
    show(el.verChip, true);

    var size = formatSize(data.size);
    var date = formatDate(data.published);
    var facts = [];
    if (size) facts.push(size);
    if (date) facts.push(date);
    if (el.facts && facts.length) {
      el.facts.textContent = facts.join(" · ");
      show(el.facts, true);
    }

    if (data.msi && el.msi) {
      el.msi.href = data.msi;
      var msiSize = formatSize(data.msiSize);
      if (el.msiSize) el.msiSize.textContent = msiSize || "MSI";
      show(el.msiRow, true);
    }

    if (data.notes && el.notes && el.notesBody) {
      el.notesVer.textContent = data.version;
      el.notesBody.textContent = data.notes.length > 320
        ? data.notes.slice(0, 320).replace(/\s+\S*$/, "") + "…"
        : data.notes;
      show(el.notes, true);
    }

    setStructuredVersion(data.version);
  }

  function renderUnavailable() {
    if (el.dl) el.dl.href = RELEASES_PAGE;
    show(el.verChip, false);
    show(el.facts, false);
    show(el.msiRow, false);
    show(el.notes, false);
  }

  function setStructuredVersion(version) {
    var tag = document.querySelector('script[type="application/ld+json"]');
    if (!tag) return;
    try {
      var data = JSON.parse(tag.textContent);
      data.softwareVersion = version;
      tag.textContent = JSON.stringify(data);
    } catch (e) { /* مش مهم */ }
  }

  /* ---- التخزين المؤقت ---- */

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || !c.ts || Date.now() - c.ts > CACHE_TTL) return null;
      return c.data;
    } catch (e) { return null; }
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: data }));
    } catch (e) { /* التخزين مقفول، مش مشكلة */ }
  }

  /* ---- التسلسل ---- */

  function attempt(fn, url) {
    return fetchJSON(url).then(fn);
  }

  function load() {
    var cached = readCache();
    if (cached) { render(cached); return; }

    attempt(fromFeed, FEED)
      .then(function (feed) {
        /* الحجم مش موجود في latest.json، فبنجيبه من الـ API لو ينفع */
        return attempt(fromApi, API).then(function (api) {
          if (api.version !== feed.version) return feed;
          return {
            version: feed.version,
            url: feed.url,
            size: api.size,
            msi: api.msi,
            msiSize: api.msiSize,
            notes: feed.notes || api.notes,
            published: feed.published || api.published
          };
        }, function () { return feed; });
      }, function () {
        return attempt(fromApi, API);
      })
      .then(function (data) {
        render(data);
        writeCache(data);
      })
      .catch(function () {
        return attempt(fromSnapshot, SNAPSHOT).then(function (data) {
          render(data);
        }, function () {
          renderUnavailable();
        });
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
