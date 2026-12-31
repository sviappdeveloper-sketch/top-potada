package com.toppotada.oyun;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.WebViewAssetLoader;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

import com.google.firebase.crashlytics.FirebaseCrashlytics;

import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;

import java.nio.charset.StandardCharsets;

import org.json.JSONObject;

import java.util.concurrent.atomic.AtomicBoolean;

import java.util.concurrent.Executor;

public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  // Firebase > Authentication > Google > Web SDK configuration > Web client ID
  private static final String WEB_CLIENT_ID = "746866370670-sts0eebodr8nm0d1f8p5brsqc971p6tu.apps.googleusercontent.com";

  private WebView web;
  private android.widget.FrameLayout kok;
  private boolean acildi = false;
  private void acilisBitti() {
    if (acildi || kok == null) return;
    acildi = true;
    kok.setBackgroundColor(0xFF211714);
    kok.invalidate();
  }
  private CredentialManager creds;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final Executor onMain = main::post;

  // ---- reklamlar ----
  private ConsentInformation consent;
  private final AtomicBoolean adsStarted = new AtomicBoolean(false);
  private InterstitialAd inter;
  private RewardedAd rewarded;
  private boolean interLoading, rewardLoading;
  // Yüklenen reklam 1 saat geçerli; 55 dk'yı geçeni atıp yenisini yükleriz.
  private static final long AD_MAX_AGE = 55L * 60 * 1000;
  private long interAt, rewardAt;
  // Başarısız yüklemede bekleme 30 sn'den başlar, her seferinde ikiye katlanır (en çok 10 dk).
  private long interWait = 30000, rewardWait = 30000;
  private static final long AD_WAIT_MAX = 10L * 60 * 1000;
  // Yönetici hesabında reklam yüklenmez (oyun adsOff(true) der; tercih kalıcı).
  private boolean adsMuted() { return getSharedPreferences("reklam", MODE_PRIVATE).getBoolean("kapali", false); }
  private void setAdsMuted(boolean on) {
    getSharedPreferences("reklam", MODE_PRIVATE).edit().putBoolean("kapali", on).apply();
    if (on) { inter = null; rewarded = null; } else { loadInter(); loadRewarded(); }
  }

  @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    creds = CredentialManager.create(this);
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
        .setDomain(HOST)
        .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
        .build();
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "TPAndroid");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        return loader.shouldInterceptRequest(r.getUrl());
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
      }
    });
    // Yatay tam ekran: çentik alanı kullanılır; üç düğmeli gezinme çubuğu varsa oyun onun yanında kalır
    if (android.os.Build.VERSION.SDK_INT >= 28) {
      android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
      lp.layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(lp);
    }
    getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    { // telefon dik dururken açılınca dönme animasyonu görünmesin
      android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
      lp.rotationAnimation = android.view.WindowManager.LayoutParams.ROTATION_ANIMATION_JUMPCUT;
      getWindow().setAttributes(lp);
    }
    web.setOverScrollMode(android.view.View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.setBackgroundColor(0xFFFBEFDC);
    kok = new android.widget.FrameLayout(this);
    kok.setBackgroundColor(0xFFFBEFDC);
    kok.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
    if (android.os.Build.VERSION.SDK_INT >= 30) kok.setOnApplyWindowInsetsListener((v, ins) -> {
      android.graphics.Insets b = android.graphics.Insets.max(ins.getInsets(android.view.WindowInsets.Type.tappableElement()), ins.getInsets(android.view.WindowInsets.Type.ime()));   // klavye açılınca oyun küçülür, yazı kutusu altında kalmaz
      v.setPadding(b.left, 0, b.right, b.bottom);
      return ins;
    });
    setContentView(kok);
    // Sistem açılış ekranı, oyunun kendi açılışı çizilene kadar kalır (en fazla 5 sn); arada boş/yarım ekran görünmez
    main.postDelayed(this::acilisBitti, 5000);
    kok.getViewTreeObserver().addOnPreDrawListener(new android.view.ViewTreeObserver.OnPreDrawListener() {
      @Override public boolean onPreDraw() {
        if (!acildi) return false;
        kok.getViewTreeObserver().removeOnPreDrawListener(this);
        return true;
      }
    });
    if (saved != null) web.restoreState(saved);
    else web.loadUrl("https://" + HOST + "/assets/www/index.html?kaynak=android");
    setupAds();
  }

  // AEA/BK kullanıcıları için izin formu (UMP), ardından AdMob başlatılır
  private void setupAds() {
    consent = UserMessagingPlatform.getConsentInformation(this);
    consent.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(),
        () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, err -> { if (consent.canRequestAds()) startAds(); }),
        err -> { if (consent.canRequestAds()) startAds(); });
    if (consent.canRequestAds()) startAds();
  }

  private void startAds() {
    if (!adsStarted.compareAndSet(false, true)) return;
    new Thread(() -> {
      MobileAds.initialize(this, st -> {});
      main.post(() -> { loadInter(); loadRewarded(); });
    }).start();
  }

  private void loadInter() {
    if (!adsStarted.get() || inter != null || interLoading || adsMuted()) return;
    interLoading = true;
    InterstitialAd.load(this, getString(R.string.ad_interstitial), new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
      @Override public void onAdLoaded(InterstitialAd ad) { interLoading = false; inter = ad; interAt = System.currentTimeMillis(); interWait = 30000; }
      @Override public void onAdFailedToLoad(LoadAdError e) { interLoading = false; inter = null; main.postDelayed(MainActivity.this::loadInter, interWait); interWait = Math.min(AD_WAIT_MAX, interWait * 2); }
    });
  }

  private void loadRewarded() {
    if (!adsStarted.get() || rewarded != null || rewardLoading || adsMuted()) return;
    rewardLoading = true;
    RewardedAd.load(this, getString(R.string.ad_rewarded), new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
      @Override public void onAdLoaded(RewardedAd ad) { rewardLoading = false; rewarded = ad; rewardAt = System.currentTimeMillis(); rewardWait = 30000; }
      @Override public void onAdFailedToLoad(LoadAdError e) { rewardLoading = false; rewarded = null; main.postDelayed(MainActivity.this::loadRewarded, rewardWait); rewardWait = Math.min(AD_WAIT_MAX, rewardWait * 2); }
    });
  }

  private void adDone(String kind, boolean ok) {
    final String js = "window.__tpAd&&window.__tpAd(" + JSONObject.quote(kind) + "," + ok + ")";
    main.post(() -> web.evaluateJavascript(js, null));
  }

  private void showInterstitial() {
    if (inter != null && System.currentTimeMillis() - interAt > AD_MAX_AGE) inter = null;
    final InterstitialAd ad = inter;
    if (ad == null) { adDone("inter", false); loadInter(); return; }
    inter = null;
    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
      @Override public void onAdDismissedFullScreenContent() { adDone("inter", true); loadInter(); }
      @Override public void onAdFailedToShowFullScreenContent(AdError e) { adDone("inter", false); loadInter(); }
    });
    ad.show(this);
  }

  private void showRewarded() {
    if (rewarded != null && System.currentTimeMillis() - rewardAt > AD_MAX_AGE) rewarded = null;
    final RewardedAd ad = rewarded;
    if (ad == null) { adDone("reward", false); loadRewarded(); return; }
    rewarded = null;
    final boolean[] earned = { false };
    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
      @Override public void onAdDismissedFullScreenContent() { adDone("reward", earned[0]); loadRewarded(); }
      @Override public void onAdFailedToShowFullScreenContent(AdError e) { adDone("reward", false); loadRewarded(); }
    });
    ad.show(this, item -> earned[0] = true);
  }

  // ---- Google Play Games: kayıtlı oyunlar (bulut kaydı) ----
  // games_app_id boşsa (Play Console'da Play Games projesi henüz yoksa) Play Games hiç çağrılmaz.
  private boolean pgsReady;
  private boolean pgsConfigured() {
    try { return getString(R.string.games_app_id).trim().length() > 0; } catch (Throwable t) { return false; }
  }
  private boolean pgsStart() {
    if (!pgsConfigured()) return false;
    if (!pgsReady) { try { PlayGamesSdk.initialize(this); pgsReady = true; } catch (Throwable t) { return false; } }
    return true;
  }
  private void cloudJs(String op, String name, boolean ok, String data) {
    final String js = "window.__tpCloud&&window.__tpCloud(" + JSONObject.quote(op) + "," + JSONObject.quote(name == null ? "" : name) + "," + ok + "," + JSONObject.quote(data == null ? "" : data) + ")";
    main.post(() -> web.evaluateJavascript(js, null));
  }
  private void pgsCheck(boolean ui) {
    if (!pgsStart()) { cloudJs("state", "", false, ""); return; }
    try {
      GamesSignInClient c = PlayGames.getGamesSignInClient(this);
      (ui ? c.signIn() : c.isAuthenticated()).addOnCompleteListener(t ->
          cloudJs("state", "", t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated(), ""));
    } catch (Throwable t) { cloudJs("state", "", false, ""); }
  }
  private void pgsLoad(final String name) {
    if (!pgsStart()) { cloudJs("load", name, false, ""); return; }
    try {
      final SnapshotsClient sc = PlayGames.getSnapshotsClient(this);
      sc.open(name, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
        try {
          if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict()) { cloudJs("load", name, false, ""); return; }
          Snapshot snap = t.getResult().getData();
          byte[] b = snap.getSnapshotContents().readFully();
          sc.discardAndClose(snap);
          cloudJs("load", name, true, b == null ? "" : new String(b, StandardCharsets.UTF_8));
        } catch (Throwable e) { cloudJs("load", name, false, ""); }
      });
    } catch (Throwable e) { cloudJs("load", name, false, ""); }
  }
  private void pgsSave(final String name, final String data) {
    if (!pgsStart()) { cloudJs("save", name, false, ""); return; }
    try {
      final SnapshotsClient sc = PlayGames.getSnapshotsClient(this);
      sc.open(name, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
        try {
          if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict()) { cloudJs("save", name, false, ""); return; }
          Snapshot snap = t.getResult().getData();
          snap.getSnapshotContents().writeBytes(data.getBytes(StandardCharsets.UTF_8));
          SnapshotMetadataChange ch = new SnapshotMetadataChange.Builder().setDescription("Top Potada kaydı").build();
          sc.commitAndClose(snap, ch).addOnCompleteListener(c -> cloudJs("save", name, c.isSuccessful(), ""));
        } catch (Throwable e) { cloudJs("save", name, false, ""); }
      });
    } catch (Throwable e) { cloudJs("save", name, false, ""); }
  }

  private void toJs(boolean ok, String val) {
    final String js = "window.__tpGoogle&&window.__tpGoogle(" + ok + "," + JSONObject.quote(val == null ? "" : val) + ")";
    main.post(() -> web.evaluateJavascript(js, null));
  }

  private void googleSignIn() {
    GetSignInWithGoogleOption opt = new GetSignInWithGoogleOption.Builder(WEB_CLIENT_ID).build();
    GetCredentialRequest req = new GetCredentialRequest.Builder().addCredentialOption(opt).build();
    creds.getCredentialAsync(this, req, new CancellationSignal(), onMain,
        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
          @Override public void onResult(GetCredentialResponse r) {
            Credential c = r.getCredential();
            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
              try { toJs(true, GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()); }
              catch (Exception e) { toJs(false, "Google yanıtı okunamadı"); }
            } else toJs(false, "Beklenmeyen giriş türü");
          }
          @Override public void onError(GetCredentialException e) {
            toJs(false, e instanceof GetCredentialCancellationException ? "cancel" : String.valueOf(e.getMessage()));
          }
        });
  }

  private void googleSignOut() {
    creds.clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), onMain,
        new CredentialManagerCallback<Void, ClearCredentialException>() {
          @Override public void onResult(Void v) {}
          @Override public void onError(ClearCredentialException e) {}
        });
  }

  private class Bridge {
    @JavascriptInterface public void hazir() { main.post(MainActivity.this::acilisBitti); }
    @JavascriptInterface public void googleSignIn() { main.post(MainActivity.this::googleSignIn); }
    @JavascriptInterface public void googleSignOut() { main.post(MainActivity.this::googleSignOut); }
    @JavascriptInterface public void showInterstitial() { main.post(MainActivity.this::showInterstitial); }
    @JavascriptInterface public void showRewarded() { main.post(MainActivity.this::showRewarded); }
    @JavascriptInterface public void adsOff(final boolean on) { main.post(() -> setAdsMuted(on)); }
    // Odayı paylaş: telefonun paylaşım menüsü (WhatsApp, SMS, e-posta...)
    @JavascriptInterface public void share(final String text) { main.post(() -> shareText(text)); }
    // Play Games kayıtlı oyunlar: oyun, ilerlemeyi oyuncunun Play Games hesabına yedekler
    @JavascriptInterface public boolean cloudOn() { return pgsReady && pgsConfigured(); }
    @JavascriptInterface public boolean cloudReady() { return pgsConfigured(); }
    @JavascriptInterface public void cloudCheck() { main.post(() -> pgsCheck(false)); }
    @JavascriptInterface public void cloudSignIn() { main.post(() -> pgsCheck(true)); }
    @JavascriptInterface public void cloudLoad(final String name) { main.post(() -> pgsLoad(name)); }
    @JavascriptInterface public void cloudSave(final String name, final String data) { main.post(() -> pgsSave(name, data)); }
    // Titreşim: "55,40,55" gibi süreler (ms; titreşim, ara, titreşim...), tam güçte
    @JavascriptInterface public void vibrate(final String pat) { main.post(() -> titret(pat)); }
    // Oyundaki JavaScript hataları: Firebase Crashlytics'e (çökme olmayan hata olarak) gider
    @JavascriptInterface public void logErr(String msg) {
      try { FirebaseCrashlytics.getInstance().recordException(new RuntimeException("JS: " + (msg == null ? "" : msg))); } catch (Throwable ignored) {}
    }
  }

  @SuppressWarnings("deprecation")
  private void titret(String pat) {
    try {
      android.os.Vibrator v;
      if (android.os.Build.VERSION.SDK_INT >= 31) v = ((android.os.VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
      else v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
      if (v == null || !v.hasVibrator() || pat == null) return;
      String[] p = pat.split(","); int n = Math.min(p.length, 12); long[] t = new long[n + 1]; int[] a = new int[n + 1];
      for (int i = 0; i < n; i++) { t[i + 1] = Math.max(0, Math.min(1000, Long.parseLong(p[i].trim()))); a[i + 1] = i % 2 == 0 ? 255 : 0; }
      if (android.os.Build.VERSION.SDK_INT >= 26) {
        android.media.AudioAttributes aa = new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_GAME).build();
        v.vibrate(android.os.VibrationEffect.createWaveform(t, a, -1), aa);
      } else v.vibrate(t, -1);
    } catch (Throwable ignored) {}
  }

  private void shareText(String text) {
    try {
      Intent send = new Intent(Intent.ACTION_SEND);
      send.setType("text/plain");
      send.putExtra(Intent.EXTRA_SUBJECT, "Top Potada odası");
      send.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
      startActivity(Intent.createChooser(send, "Odayı paylaş"));
    } catch (Exception ignored) {}
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
