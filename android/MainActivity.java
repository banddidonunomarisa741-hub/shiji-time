package app.studyatlas.shiji;

import android.app.Activity;
import android.app.AlertDialog;
import android.provider.MediaStore;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int IMPORT = 117, EXPORT = 118, PHOTO = 119, ALBUM = 120;
    private WebView web;
    private FrameLayout frame;
    private ValueCallback<Uri[]> picker;
    private String exportBody;
    private boolean loadingError;
    private boolean decoding;
    private void message(String s) {
        Toast.makeText(getApplicationContext(),s,Toast.LENGTH_LONG).show();
    }
    @Override protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        if(savedState==null)PairingImage.clear(this);
        frame = new FrameLayout(this);
        if (Build.VERSION.SDK_INT>=35) {
            frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    Insets safe=insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                    v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
        }
        setContentView(frame);
        createBrowser();
    }
    private void createBrowser() {
        loadingError=false;
        try {
            WebView current = new WebView(this);
            web=current;
            frame.addView(current,new FrameLayout.LayoutParams(-1,-1));
            WebSettings settings=current.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(false);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setAllowUniversalAccessFromFileURLs(false);
            settings.setAllowFileAccessFromFileURLs(false);
            settings.setSupportMultipleWindows(false);
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setSupportZoom(false);
            settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
            settings.setGeolocationEnabled(false);
            current.setBackgroundColor(0xfffafaf8);
            current.setOverScrollMode(View.OVER_SCROLL_NEVER);
            current.addJavascriptInterface(new Commands(),"ShijiAndroid");
            current.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r) {
                    Uri u=r.getUrl();
                    return !local(u) || !r.isForMainFrame() || !"/index.html".equals(u.getPath());
                }
                @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request) {
                    Uri u=request.getUrl();
                    if (!local(u) || !"GET".equals(request.getMethod())) return denied();
                    String path=u.getPath();
                    if(path==null || path.length()<2 || path.contains("..") || !path.matches("/[a-zA-Z0-9_./-]+"))return denied();
                    String file=path.substring(1);
                    try {
                        Map<String,String> headers=new HashMap<String,String>();
                        headers.put("Cache-Control","no-store");
                        headers.put("X-Content-Type-Options","nosniff");
                        headers.put("Referrer-Policy","no-referrer");
                        headers.put("Content-Security-Policy","frame-src 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; connect-src 'self' wss://broker.emqx.io:8084 wss://broker.hivemq.com:8884");
                        InputStream input=getAssets().open("site/"+file,AssetManager.ACCESS_STREAMING);
                        String contentType=mime(file);
                        String enc=contentType.startsWith("image/")? null:"utf-8";
                        return new WebResourceResponse(contentType,enc,200,"OK",headers,input);
                    } catch (Exception e) {return denied();}
                }
                @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse response) {
                    if(r.isForMainFrame()) loadFailed();
                }
                @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError error) {
                    if(r.isForMainFrame()) loadFailed();
                }
                @Override public void onPageFinished(WebView view, String url) {
                    if(!START.equals(url))return;
                    view.postDelayed(()->{
                        if(view==web && !isDestroyed() && !isFinishing()) {
                            view.evaluateJavascript("!!document.querySelector('#root > .loading')",waiting->{
                                if("true".equals(waiting))loadFailed();
                            });
                        }
                    },12000);
                }
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                    if(v==web) {
                        frame.removeView(v);
                        web=null;
                        v.destroy();
                        loadFailed();
                    }
                    return true;
                }
            });
            current.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams args) {
                    if(picker!=null)picker.onReceiveValue(null);
                    picker=cb;
                    Intent select=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    select.addCategory(Intent.CATEGORY_OPENABLE);
                    select.setType("*/*");
                    try {startActivityForResult(select,IMPORT);}
                    catch (Exception e) {picker.onReceiveValue(null);picker=null;message("无法打开文件选择器");}
                    return true;
                }
            });
            current.loadUrl(START);
        } catch(RuntimeException e){loadFailed();}
    }
    private boolean local(Uri u) {
        return u!=null && "https".equals(u.getScheme()) && HOST.equals(u.getAuthority());
    }
    private WebResourceResponse denied() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));
    }
    private String mime(String s) {
        String f=s.toLowerCase(Locale.ROOT);
        if(f.endsWith(".html"))return "text/html";
        if(f.endsWith(".js")||f.endsWith(".mjs"))return "application/javascript";
        if(f.endsWith(".css"))return "text/css";
        if(f.endsWith(".json"))return "application/json";
        if(f.endsWith(".webmanifest"))return "application/manifest+json";
        if(f.endsWith(".png"))return "image/png";
        if(f.endsWith(".ico"))return "image/x-icon";
        if(f.endsWith(".svg"))return "image/svg+xml";
        if(f.endsWith(".woff2"))return "font/woff2";
        return "application/octet-stream";
    }
    private void loadFailed() {
        if(isFinishing()||isDestroyed()||loadingError)return;
        loadingError=true;
        new AlertDialog.Builder(MainActivity.this).setTitle("时迹暂时无法打开")
            .setMessage("请更新 Android 系统 WebView 或 Chrome，然后重试。已保存的数据仍留在本机。")
            .setPositiveButton("重试",(d,w)->recreate()).setNegativeButton("关闭",(d,w)->finish())
            .setCancelable(false).show();
    }
    public final class Commands {
        @JavascriptInterface public void saveText(final String suggestedName,final String text) {
            runOnUiThread(()->{
                if(exportBody!=null){message("请先完成上一次导出");return;}
                if(text==null||text.length()>16*1024*1024){message("导出内容为空或超过大小限制");return;}
                String name=suggestedName==null?"时迹备份.json":suggestedName.replaceAll("[\\\\/:*?\"<>|\\p{Cc}]","_");
                if(name.length()>140 || !name.matches(".+\\.(json|csv|txt|md)"))name="时迹备份.json";
                String type=name.endsWith(".csv")?"text/csv":name.endsWith(".json")?"application/json":"text/plain";
                Intent create=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                create.addCategory(Intent.CATEGORY_OPENABLE);
                create.setType(type);
                create.putExtra(Intent.EXTRA_TITLE,name);
                exportBody=text;
                try {startActivityForResult(create,EXPORT);}
                catch(Exception ex){exportBody=null;message("无法打开系统保存窗口");}
            });
        }
        @JavascriptInterface public void copyText(final String text) {
            if(text==null||text.length()>256000)return;
            runOnUiThread(()->{
                try {
                    ClipboardManager clipboard=getSystemService(ClipboardManager.class);
                    ClipData clip=ClipData.newPlainText("时迹",text);
                    if(Build.VERSION.SDK_INT>=33) {
                        android.os.PersistableBundle b=new android.os.PersistableBundle();
                        b.putBoolean("android.content.extra.IS_SENSITIVE",true);
                        clip.getDescription().setExtras(b);
                    }
                    clipboard.setPrimaryClip(clip);
                }catch(RuntimeException ex){message("未能复制，请长按文字手动复制");}
            });
        }
        @JavascriptInterface public void scanCode() {
            runOnUiThread(()->{
                if(decoding) {message("正在识别上一张图片");return;}
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("识别配对二维码")
                    .setItems(new String[]{"用系统相机拍一张","从相册选一张"},(dialog,which)->{
                        try {
                            if(which==0){
                                Uri output=PairingImage.begin(MainActivity.this);
                                Intent photo=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                                photo.putExtra(MediaStore.EXTRA_OUTPUT,output);
                                photo.setClipData(ClipData.newRawUri("配对二维码",output));
                                photo.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                startActivityForResult(photo,PHOTO);
                            }else{
                                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                                pick.addCategory(Intent.CATEGORY_OPENABLE);
                                pick.setType("image/*");
                                startActivityForResult(pick,ALBUM);
                            }
                        } catch(Exception ex) {
                            PairingImage.clear(MainActivity.this);
                            message("无法打开系统相机或相册，请粘贴配对码");
                        }
                    })
                    .setNegativeButton("取消",null).show();
            });
        }
    }
    private void readPairingImage(Uri selected) {
        decoding=true;
        new Thread(()->{
            String raw=null;
            try { raw=DecodePairing.decode(MainActivity.this,selected); }
            catch(Exception ignored){}
            finally {if(selected==null)PairingImage.clear(MainActivity.this);}
            final String payload=raw;
            runOnUiThread(()->{
                decoding=false;
                if(web==null || isDestroyed() || isFinishing())return;
                if(payload==null || payload.length()>256 || !payload.matches("[0-9a-zA-Z._ =/-]+")){
                    message("未识别配对码，请将二维码拍大一些，或粘贴配对码");
                    return;
                }
                String quoted=JSONObject.quote(payload);
                web.evaluateJavascript("if(typeof window.pairByScan==='function') window.pairByScan("+quoted+");",null);
            });
        }).start();
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        boolean chosen=uri!=null && "content".equals(uri.getScheme());
        if(request==IMPORT) {
            if(picker!=null) {
                picker.onReceiveValue(chosen?new Uri[]{uri}:null);
                picker=null;
            }
        } else if(request==EXPORT) {
            final String text=exportBody;
            exportBody=null;
            if(!chosen || text==null) {
                if(result==RESULT_OK)message("保存未完成，请重新导出");
                return;
            }
            new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")) {
                    if(out==null)throw new java.io.IOException();
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                }catch(Exception e){runOnUiThread(()->message("未保存，请选择其他文件夹后重试"));return;}
                runOnUiThread(()->message("已保存到所选位置"));
            }).start();
        } else if(request==PHOTO){
            if(result==RESULT_OK)readPairingImage(null);
            else PairingImage.clear(this);
        } else if(request==ALBUM && chosen){
            readPairingImage(uri);
        }
    }
    @Override public void onBackPressed() {
        if(web==null) {super.onBackPressed();return;}
        web.evaluateJavascript("(function(){var d=document.querySelector('dialog[open]'); if(d){d.close();return true;} return false})();",
            result->{if(!"true".equals(result))moveTaskToBack(true);});
    }
    @Override protected void onPause() {if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume() {super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy() {
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
        if(web!=null){frame.removeView(web);web.removeJavascriptInterface("ShijiAndroid");web.destroy();web=null;}
        super.onDestroy();
    }
}
