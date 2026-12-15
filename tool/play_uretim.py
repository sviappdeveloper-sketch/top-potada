"""Kapalı testteki (alpha) son sürümü Google Play üretim (production) kanalına alır.

GitHub Actions (play-uretim.yml) çağırır; PLAY_TOKEN Workload Identity ile gelir.
Önce tüm kanalları ve üretim ülke ayarını yazdırır, sonra alpha'daki son
tamamlanmış sürümü üretime %100 koyup incelemeye gönderir.
"""
import json
import os
import sys
import urllib.error
import urllib.request

PAKET = "com.toppotada.oyun"
API = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PAKET}"
TOKEN = os.environ["PLAY_TOKEN"]


def istek(yontem, url, govde=None):
    veri = json.dumps(govde).encode() if govde is not None else None
    r = urllib.request.Request(url, data=veri, method=yontem,
                               headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=300) as y:
            b = y.read()
            return json.loads(b) if b else {}
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{yontem} {url.split(PAKET)[-1]} -> {e.code}: {e.read().decode()[:1500]}") from None


def main():
    edit = istek("POST", f"{API}/edits", {})["id"]
    print("Düzenleme açıldı:", edit)
    kanallar = istek("GET", f"{API}/edits/{edit}/tracks").get("tracks", [])
    for t in kanallar:
        for r in t.get("releases", []):
            print(f"KANAL {t['track']}: {r.get('status')} {r.get('versionCodes')} {r.get('name', '')} notlar={r.get('releaseNotes')}")
    try:
        print("ÜRETİM ÜLKELERİ:", json.dumps(istek("GET", f"{API}/edits/{edit}/countryAvailability/production"))[:600])
    except RuntimeError as e:
        print("Ülke bilgisi okunamadı:", e)

    alpha = next((t for t in kanallar if t["track"] == "alpha"), None)
    rel = None
    if alpha:
        tamam = [r for r in alpha.get("releases", []) if r.get("status") == "completed" and r.get("versionCodes")]
        if tamam:
            rel = max(tamam, key=lambda r: max(int(v) for v in r["versionCodes"]))
    if not rel:
        print("HATA: alpha kanalında tamamlanmış sürüm yok.")
        sys.exit(1)
    kodlar = rel["versionCodes"]
    uretim = next((t for t in kanallar if t["track"] == "production"), {})
    if any(set(kodlar) <= set(r.get("versionCodes", [])) and r.get("status") in ("completed", "inProgress")
           for r in uretim.get("releases", [])):
        print("Bu sürüm zaten üretimde:", kodlar)
        istek("DELETE", f"{API}/edits/{edit}")
        return

    yeni = {"versionCodes": kodlar, "status": "completed"}
    if rel.get("name"):
        yeni["name"] = rel["name"]
    if rel.get("releaseNotes"):
        yeni["releaseNotes"] = rel["releaseNotes"]
    istek("PUT", f"{API}/edits/{edit}/tracks/production", {"track": "production", "releases": [yeni]})
    print("Üretim kanalına eklendi (taslak):", kodlar)
    try:
        istek("POST", f"{API}/edits/{edit}:commit")
        print("SONUÇ: ÜRETİME GÖNDERİLDİ, Google incelemesine girdi. Sürüm kodu", kodlar)
    except RuntimeError as e:
        print("Commit hatası:", e)
        if "changesNotSentForReview" in str(e):
            istek("POST", f"{API}/edits/{edit}:commit?changesNotSentForReview=true")
            print("SONUÇ: Üretime kaydedildi ama incelemeye GÖNDERİLMEDİ (Yayın özeti'nden gönderilmeli).")
            return
        sys.exit(1)


if __name__ == "__main__":
    main()
