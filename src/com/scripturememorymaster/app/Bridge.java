package com.scripturememorymaster.app;

import android.Manifest;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.webkit.JavascriptInterface;

/** Methods callable from the page as window.Android. Everything stays on the device. */
public class Bridge {
    private final MainActivity a;

    Bridge(MainActivity activity) { a = activity; }

    @JavascriptInterface
    public void saveBackup(String json) {
        if (json != null && json.length() < 4000000) a.prefs().edit().putString("backup", json).apply();
    }

    @JavascriptInterface
    public String loadBackup() { return a.prefs().getString("backup", ""); }

    @JavascriptInterface
    public void setReminder(boolean on, int hour, int minute) {
        a.prefs().edit().putBoolean("rem_on", on).putInt("rem_h", hour).putInt("rem_m", minute).apply();
        if (on) {
            if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                a.runOnUiThread(new Runnable() { public void run() { a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7); } });
            }
            ReminderReceiver.schedule(a);
        } else {
            ReminderReceiver.cancel(a);
        }
    }

    @JavascriptInterface
    public void updateReminderText(String title, String body) {
        a.prefs().edit().putString("rem_title", title).putString("rem_body", body).apply();
    }

    @JavascriptInterface
    public void speak(final String text) {
        a.runOnUiThread(new Runnable() { public void run() { if (a.ttsReady) a.speakNow(text); else a.pendingSpeech = text; } });
    }

    @JavascriptInterface
    public void stopSpeak() {
        a.runOnUiThread(new Runnable() { public void run() { a.pendingSpeech = null; if (a.tts != null) a.tts.stop(); } });
    }

    @JavascriptInterface
    public void copy(final String text) {
        a.runOnUiThread(new Runnable() { public void run() {
            ClipboardManager cm = (ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Scripture Memory Master backup", text));
        } });
    }

    @JavascriptInterface
    public void share(final String text) {
        a.runOnUiThread(new Runnable() { public void run() {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, "Scripture Memory Master backup");
            i.putExtra(Intent.EXTRA_TEXT, text);
            a.startActivity(Intent.createChooser(i, "Share backup"));
        } });
    }

    @JavascriptInterface
    public void setBars(final String statusHex, final String navHex, final boolean darkIcons) {
        a.runOnUiThread(new Runnable() { public void run() {
            try {
                a.getWindow().setStatusBarColor(Color.parseColor(statusHex));
                a.getWindow().setNavigationBarColor(Color.parseColor(navHex));
                a.web.setBackgroundColor(Color.parseColor(statusHex));
                int flags = View.SYSTEM_UI_FLAG_VISIBLE;
                if (darkIcons && Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                a.getWindow().getDecorView().setSystemUiVisibility(flags);
            } catch (Exception ignored) { }
        } });
    }

    @JavascriptInterface
    public void appReady() { }
}
