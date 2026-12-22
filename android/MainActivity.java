package __PKG__;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Iterator;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int REQ_PICK = 1, REQ_SAVE = 2, REQ_MIC = 3;

    private WebView web;
    private ValueCallback<Uri[]> pickCallback;
    private String pendingText;
    private File pendingFile;
    private FileOutputStream pendingOut;
    private PermissionRequest pendingPerm;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int bg = Color.parseColor(dark ? "__BG_DARK__" : "__BG_LIGHT__");
        Window w = getWindow();
        w.setStatusBarColor(bg);
        w.setNavigationBarColor(bg);
        w.getDecorView().setBackgroundColor(bg);
        // ícones escuros só quando o fundo é claro (o Muv é sempre escuro)
        boolean lightBg = Color.red(bg) * 299 + Color.green(bg) * 587 + Color.blue(bg) * 114 > 128000;
        if (lightBg) {
            int f = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            w.getDecorView().setSystemUiVisibility(f);
        }

        web = new WebView(this);
        web.setBackgroundColor(bg);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                String u = req.getUrl().toString();
                if (!u.startsWith(ORIGIN)) return null;
                String path = req.getUrl().getPath();
                if (path == null || path.equals("/")) path = "/index.html";
                try {
                    InputStream in = getAssets().open(path.substring(1));
                    String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "application/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : "application/octet-stream";
                    return new WebResourceResponse(mime, "UTF-8", in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                String u = req.getUrl().toString();
                if (u.startsWith(ORIGIN) || u.startsWith("file:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl())); } catch (ActivityNotFoundException ignored) { }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pickCallback != null) pickCallback.onReceiveValue(null);
                pickCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                ArrayList<String> types = new ArrayList<>();
                for (String t : p.getAcceptTypes()) {
                    for (String part : t.split(",")) {
                        part = part.trim();
                        if (part.isEmpty()) continue;
                        if (part.equals(".json")) part = "application/json";
                        else if (part.equals(".csv")) part = "text/csv";
                        else if (part.equals(".zip")) part = "application/zip";
                        else if (part.startsWith(".")) continue;
                        if (!types.contains(part)) types.add(part);
                    }
                }
                boolean media = types.contains("image/*") || types.contains("video/*") || types.contains("audio/*");
                if (!media) { types.add("text/plain"); types.add("text/comma-separated-values"); types.add("application/octet-stream"); types.add("application/x-zip-compressed"); }
                i.setType(types.size() == 1 ? types.get(0) : "*/*");
                if (types.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, media ? "Escolher mídia" : "Escolher arquivo"), REQ_PICK);
                } catch (ActivityNotFoundException e) {
                    pickCallback = null;
                    cb.onReceiveValue(null);
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(new Runnable() {
                    public void run() {
                        boolean wantsMic = false;
                        for (String res : r.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) wantsMic = true;
                        if (!wantsMic) { r.deny(); return; }
                        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                        } else {
                            pendingPerm = r;
                            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                        }
                    }
                });
            }
        });

        setContentView(web);
        SharedPreferences prefs = getSharedPreferences("app", MODE_PRIVATE);
        if (!prefs.getBoolean("migrated", false)) web.loadUrl("file:///android_asset/migrate.html");
        else web.loadUrl(ORIGIN + "index.html");
    }

    private File migrationFile() { return new File(getFilesDir(), "migration.json"); }

    private static boolean allowedHost(String h) {
        return "api.themoviedb.org".equals(h) || "itunes.apple.com".equals(h) || "www.googleapis.com".equals(h);
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(code, null); } });
    }

    private class Bridge {
        @JavascriptInterface
        public void migrateDone(String json) {
            try {
                if (json != null && json.length() > 2) {
                    FileOutputStream o = new FileOutputStream(migrationFile());
                    o.write(json.getBytes("UTF-8"));
                    o.close();
                }
            } catch (Exception ignored) { }
            getSharedPreferences("app", MODE_PRIVATE).edit().putBoolean("migrated", true).apply();
            runOnUiThread(new Runnable() { public void run() { web.loadUrl(ORIGIN + "index.html"); } });
        }

        @JavascriptInterface
        public String takeMigration() {
            File f = migrationFile();
            if (!f.exists()) return "";
            try {
                FileInputStream in = new FileInputStream(f);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] b = new byte[8192]; int n;
                while ((n = in.read(b)) > 0) bo.write(b, 0, n);
                in.close();
                f.renameTo(new File(getFilesDir(), "migration.done.json"));
                return new String(bo.toByteArray(), "UTF-8");
            } catch (Exception e) { return ""; }
        }

        /** Apenas o endpoint do próprio app em endereços de rede privada ou Tailscale. */
        @JavascriptInterface
        public void sync(final String id, final String ip, final int port, final String body) {
            new Thread(new Runnable() {
                public void run() {
                    HttpURLConnection c = null;
                    try {
                        if (!android.util.Patterns.IP_ADDRESS.matcher(ip).matches() || ip.contains(":") ||
                                port < 1 || port > 65535) throw new IllegalArgumentException();
                        java.net.InetAddress host = java.net.InetAddress.getByName(ip);
                        byte[] addr = host.getAddress();
                        if (!host.isSiteLocalAddress() && !(addr[0] == 100 && (addr[1] & 192) == 64))
                            throw new IllegalArgumentException();
                        URL url = new URL("http", host.getHostAddress(), port, "/muv/sync");
                        c = (HttpURLConnection) url.openConnection(java.net.Proxy.NO_PROXY);
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(6000);
                        c.setReadTimeout(12000);
                        c.setRequestMethod("POST");
                        c.setRequestProperty("Origin", "https://appassets.androidplatform.net");
                        c.setRequestProperty("Content-Type", "application/json");
                        c.setDoOutput(true);
                        byte[] data = body.getBytes("UTF-8");
                        c.setFixedLengthStreamingMode(data.length);
                        try (OutputStream out = c.getOutputStream()) { out.write(data); }
                        int status = c.getResponseCode();
                        if (status != 200 && status != 409) { reply(id, status, "{}"); return; }
                        try (InputStream in = status == 409 ? c.getErrorStream() : c.getInputStream()) {
                            ByteArrayOutputStream meta = new ByteArrayOutputStream();
                            byte[] buf = new byte[512];
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                if (meta.size() + n > 2048) throw new IllegalArgumentException();
                                meta.write(buf, 0, n);
                            }
                            reply(id, status, meta.toString("UTF-8"));
                        }
                    } catch (Exception e) { reply(id, 0, ""); }
                    finally { if (c != null) c.disconnect(); }
                }
            }).start();
        }

        @JavascriptInterface
        public void http(final String id, final String url, final String headersJson) {
            new Thread(new Runnable() {
                public void run() {
                    HttpURLConnection c = null;
                    try {
                        URL u = new URL(url);
                        if (!"https".equals(u.getProtocol()) || !allowedHost(u.getHost())) { reply(id, 0, "host não permitido"); return; }
                        c = (HttpURLConnection) u.openConnection();
                        c.setConnectTimeout(12000);
                        c.setReadTimeout(15000);
                        JSONObject h = new JSONObject(headersJson == null || headersJson.isEmpty() ? "{}" : headersJson);
                        Iterator<String> keys = h.keys();
                        while (keys.hasNext()) { String k = keys.next(); c.setRequestProperty(k, h.getString(k)); }
                        int code = c.getResponseCode();
                        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        if (in != null) { byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); in.close(); }
                        reply(id, code, new String(bo.toByteArray(), "UTF-8"));
                    } catch (Exception e) {
                        reply(id, 0, String.valueOf(e.getMessage()));
                    } finally { if (c != null) c.disconnect(); }
                }
            }).start();
        }

        private void reply(String id, int status, String body) {
            js("window.__appHttp&&__appHttp(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(body) + ")");
        }

        @JavascriptInterface
        public void saveFile(final String name, final String content) {
            pendingText = content;
            pendingFile = null;
            create(name, name.endsWith(".csv") ? "text/csv" : "application/json");
        }

        @JavascriptInterface
        public void fileBegin(String name, String mime) {
            try {
                closeOut();
                pendingFile = new File(getCacheDir(), "export.tmp");
                pendingOut = new FileOutputStream(pendingFile);
                pendingText = null;
                pendingName = name; pendingMime = mime;
            } catch (Exception e) { pendingOut = null; }
        }

        @JavascriptInterface
        public void fileChunk(String b64) {
            try { if (pendingOut != null) pendingOut.write(Base64.decode(b64, Base64.DEFAULT)); } catch (Exception e) { closeOut(); }
        }

        @JavascriptInterface
        public void fileEnd() {
            closeOut();
            if (pendingFile != null && pendingFile.exists()) create(pendingName, pendingMime);
        }

        @JavascriptInterface
        public void fileAbort() { closeOut(); if (pendingFile != null) pendingFile.delete(); pendingFile = null; }
    }

    private String pendingName, pendingMime;

    private void closeOut() { try { if (pendingOut != null) pendingOut.close(); } catch (Exception ignored) { } pendingOut = null; }

    private void create(final String name, final String mime) {
        runOnUiThread(new Runnable() {
            public void run() {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, REQ_SAVE); }
                catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "Nenhum app para salvar arquivos.", Toast.LENGTH_LONG).show(); }
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        if (req == REQ_MIC && pendingPerm != null) {
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) pendingPerm.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pendingPerm.deny();
            pendingPerm = null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_PICK) {
            if (pickCallback != null) {
                Uri[] r = null;
                if (res == RESULT_OK && data != null) {
                    ClipData cd = data.getClipData();
                    if (cd != null && cd.getItemCount() > 0) {
                        r = new Uri[cd.getItemCount()];
                        for (int k = 0; k < cd.getItemCount(); k++) r[k] = cd.getItemAt(k).getUri();
                    } else if (data.getData() != null) r = new Uri[]{data.getData()};
                }
                pickCallback.onReceiveValue(r);
                pickCallback = null;
            }
            return;
        }
        if (req == REQ_SAVE) {
            boolean ok = false;
            if (res == RESULT_OK && data != null && data.getData() != null) {
                OutputStream os = null; InputStream in = null;
                try {
                    os = getContentResolver().openOutputStream(data.getData(), "wt");
                    if (pendingText != null) os.write(pendingText.getBytes("UTF-8"));
                    else if (pendingFile != null) {
                        in = new FileInputStream(pendingFile);
                        byte[] b = new byte[1 << 16]; int n;
                        while ((n = in.read(b)) > 0) os.write(b, 0, n);
                    }
                    ok = true;
                } catch (Exception e) {
                    Toast.makeText(this, "Falha ao salvar: " + e.getMessage(), Toast.LENGTH_LONG).show();
                } finally {
                    try { if (os != null) os.close(); } catch (Exception ignored) { }
                    try { if (in != null) in.close(); } catch (Exception ignored) { }
                }
            }
            pendingText = null;
            if (pendingFile != null) { pendingFile.delete(); pendingFile = null; }
            web.evaluateJavascript("window.appSaved&&appSaved(" + ok + ")", null);
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.appBack&&appBack())?'1':'0'", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (v == null || !v.contains("1")) moveTaskToBack(true); }
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
