package in.co.perfectedu.app;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;

/** PerfectEdu: the live school portal plus an offline demo, both in one WebView. */
public class MainActivity extends Activity {
    static final String DEMO = "appassets.androidplatform.net", LIVE = "www.perfectedu.co.in";
    static final String HOME = "https://appassets.androidplatform.net/home.html";
    WebView web, printer;
    ValueCallback upload;
    byte[] pending;

    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF102E50);
        getWindow().setNavigationBarColor(0xFF102E50);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(this), "PerfectEduFiles");
        web.setWebViewClient(new Pages(this));
        web.setWebChromeClient(new Chrome(this));
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF102E50);
        frame.addView(web);
        // Android 15 and later draw behind the system bars, so the page is kept clear of them and of the keyboard.
        if (Build.VERSION.SDK_INT >= 30) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edge = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edge.left, edge.top, edge.right, edge.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    void toast(String text) { Toast.makeText(this, text, 1).show(); }

    static boolean ours(Uri u) {
        if (!"https".equals(u.getScheme())) return false;
        return DEMO.equals(u.getHost()) || LIVE.equals(u.getHost());
    }

    void outside(Uri u) {
        String s = u.getScheme();
        String action = "android.intent.action.VIEW";
        if ("tel".equals(s)) action = "android.intent.action.DIAL";
        else if ("sms".equals(s) || "smsto".equals(s) || "mailto".equals(s)) action = "android.intent.action.SENDTO";
        else if (!"https".equals(s)) return;
        try { startActivity(new Intent(action, u)); }
        catch (RuntimeException e) { toast("यासाठी फोनमध्ये योग्य ॲप नाही."); }
    }

    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 1) picked(result, data);
        if (code == 2) write(result, data);
    }

    void picked(int result, Intent data) {
        if (upload == null) return;
        Uri[] files = null;
        if (result == -1 && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) {
                files = new Uri[clip.getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = clip.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                files = new Uri[1];
                files[0] = data.getData();
            }
        }
        upload.onReceiveValue(files);
        upload = null;
    }

    void write(int result, Intent data) {
        byte[] bytes = pending;
        pending = null;
        if (result != -1 || data == null || bytes == null) return;
        try {
            OutputStream out = getContentResolver().openOutputStream(data.getData());
            out.write(bytes);
            out.close();
            toast("फाइल जतन झाली.");
        } catch (Exception e) { toast("फाइल जतन झाली नाही."); }
    }

    void save(String name, String encoded) {
        try {
            pending = Base64.decode(encoded, 0);
            Intent i = new Intent("android.intent.action.CREATE_DOCUMENT");
            i.addCategory("android.intent.category.OPENABLE");
            i.setType("application/octet-stream");
            i.putExtra("android.intent.extra.TITLE", name);
            startActivityForResult(i, 2);
        } catch (RuntimeException e) { pending = null; toast("फाइल जतन झाली नाही."); }
    }

    /** Hands one PDF to WhatsApp (the parent's chat when it can), WhatsApp Business, or the phone's share list. */
    void share(String name, String encoded, String mobile, String text) {
        try {
            String clean = name.replaceAll("[^A-Za-z0-9_.-]", "_");
            File folder = new File(getCacheDir(), "share");
            folder.mkdirs();
            FileOutputStream out = new FileOutputStream(new File(folder, clean));
            out.write(Base64.decode(encoded, 0));
            out.close();
            Uri file = Uri.parse("content://" + getPackageName() + ".files/" + clean);
            if (send(file, "com.whatsapp", mobile, text)) return;
            if (send(file, "com.whatsapp.w4b", mobile, text)) return;
            startActivity(Intent.createChooser(sending(file, mobile, text), "PDF पाठवा"));
        } catch (Exception e) { toast("PDF पाठवता आली नाही."); }
    }

    Intent sending(Uri file, String mobile, String text) {
        Intent i = new Intent("android.intent.action.SEND");
        i.setType("application/pdf");
        i.putExtra("android.intent.extra.STREAM", file);
        i.putExtra("android.intent.extra.TEXT", text);
        i.setClipData(ClipData.newRawUri("PDF", file));
        i.addFlags(1);
        if (mobile.length() > 0) i.putExtra("jid", mobile + "@s.whatsapp.net");
        return i;
    }

    boolean send(Uri file, String app, String mobile, String text) {
        try {
            Intent i = sending(file, mobile, text);
            i.setPackage(app);
            startActivity(i);
            return true;
        } catch (RuntimeException e) { return false; }
    }

    void print(String html) {
        printer = new WebView(this);
        printer.getSettings().setAllowFileAccess(false);
        printer.setWebViewClient(new PrintPages(this));
        printer.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    void sendToPrinter(WebView view) {
        try {
            PrintManager m = (PrintManager) getSystemService("print");
            m.print("PerfectEdu", view.createPrintDocumentAdapter("PerfectEdu"), null);
        } catch (RuntimeException e) { toast("या फोनवर प्रिंट उपलब्ध नाही."); }
    }

    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}

class Pages extends WebViewClient {
    final MainActivity app;
    Pages(MainActivity app) { this.app = app; }

    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri u = request.getUrl();
        if (!MainActivity.DEMO.equals(u.getHost())) return null;
        String path = u.getPath();
        String type = "text/html";
        if (path.endsWith(".js")) type = "text/javascript";
        if (path.endsWith(".css")) type = "text/css";
        try { return new WebResourceResponse(type, "utf-8", app.getAssets().open(path.substring(1))); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); }
    }

    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (!request.isForMainFrame() || MainActivity.ours(request.getUrl())) return false;
        app.outside(request.getUrl());
        return true;
    }

    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (request.isForMainFrame()) view.loadUrl("https://appassets.androidplatform.net/offline.html");
    }

    public void onPageFinished(WebView view, String url) {
        if (MainActivity.ours(Uri.parse(url))) view.evaluateJavascript(HOOKS.JS, null);
    }
}

class PrintPages extends WebViewClient {
    final MainActivity app;
    boolean sent;
    PrintPages(MainActivity app) { this.app = app; }
    public void onPageFinished(WebView view, String url) {
        if (sent) return;
        sent = true;
        app.sendToPrinter(view);
    }
}

class Chrome extends WebChromeClient {
    final MainActivity app;
    Chrome(MainActivity app) { this.app = app; }

    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (app.upload != null) app.upload.onReceiveValue(null);
        app.upload = callback;
        try {
            Intent i = new Intent("android.intent.action.OPEN_DOCUMENT");
            i.addCategory("android.intent.category.OPENABLE");
            i.setType("*/*");
            i.putExtra("android.intent.extra.ALLOW_MULTIPLE", params.getMode() == 1);
            app.startActivityForResult(i, 1);
        } catch (RuntimeException e) { app.upload = null; return false; }
        return true;
    }

    public void onPermissionRequest(PermissionRequest request) {
        if (!MainActivity.ours(request.getOrigin())) { request.deny(); return; }
        String[] wanted = request.getResources();
        for (int i = 0; i < wanted.length; i++) {
            String need = "android.permission.CAMERA";
            if (wanted[i].endsWith("AUDIO_CAPTURE")) need = "android.permission.RECORD_AUDIO";
            if (app.checkSelfPermission(need) != 0) {
                String[] ask = new String[1];
                ask[0] = need;
                app.requestPermissions(ask, 3);
                request.deny();
                app.toast("परवानगी दिल्यावर पुन्हा प्रयत्न करा.");
                return;
            }
        }
        request.grant(wanted);
    }
}

class Bridge {
    final MainActivity app;
    Bridge(MainActivity app) { this.app = app; }
    @JavascriptInterface public void save(String name, String encoded) { app.runOnUiThread(new Job(app, name, encoded)); }
    @JavascriptInterface public void print(String html) { app.runOnUiThread(new Job(app, null, html)); }
    @JavascriptInterface public void share(String name, String encoded, String mobile, String text) { app.runOnUiThread(new ShareJob(app, name, encoded, mobile, text)); }
}

class Job implements Runnable {
    final MainActivity app; final String name, body;
    Job(MainActivity app, String name, String body) { this.app = app; this.name = name; this.body = body; }
    public void run() { if (name == null) app.print(body); else app.save(name, body); }
}

class ShareJob implements Runnable {
    final MainActivity app; final String name, body, mobile, text;
    ShareJob(MainActivity app, String name, String body, String mobile, String text) { this.app = app; this.name = name; this.body = body; this.mobile = mobile; this.text = text; }
    public void run() { app.share(name, body, mobile, text); }
}
