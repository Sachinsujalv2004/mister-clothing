package com.misterclothing.g2w.trial;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.view.View;
import android.webkit.*;
import android.widget.*;
import androidx.core.content.FileProvider;
import androidx.webkit.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView web;
    private PhotoTransfer transfer; // Accessed only on the serial IO executor.
    private volatile long generation = 0;
    private volatile boolean chooserOpen = false;
    private PhotoTransfer shareQueue;
    private int shareGroupIndex;
    private volatile boolean destroyed = false;
    private ValueCallback<Uri[]> fileChooser;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(Color.rgb(248,246,240));
        root.setOnApplyWindowInsetsListener((view,insets)->{
            view.setPadding(0,insets.getSystemWindowInsetTop(),0,insets.getSystemWindowInsetBottom());return insets;
        });
        web = new WebView(this); root.addView(web,new FrameLayout.LayoutParams(-1,-1)); setContentView(root);
        WebSettings settings = web.getSettings(); settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        // Android's system photo picker returns content:// URIs. Allow those
        // temporary grants while continuing to block direct filesystem access.
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true); CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        PortalSessionBackup sessionBackup = new PortalSessionBackup(this);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(fileChooser!=null)fileChooser.onReceiveValue(null);
                fileChooser=callback;
                try{
                    Intent picker=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    picker.addCategory(Intent.CATEGORY_OPENABLE);
                    picker.setType("image/*");
                    picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(Intent.createChooser(picker,"Choose stock photos"),43);
                }
                catch(ActivityNotFoundException error){fileChooser.onReceiveValue(null);fileChooser=null;showStatus("No photo picker is available on this phone.",false);}
                return true;
            }
        });
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
                || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            new AlertDialog.Builder(this).setTitle("Update Android System WebView")
                .setMessage("Update Android System WebView or Chrome from Google Play, then reopen Mister Clothing.")
                .setPositiveButton("Close",(d,w)->finish()).setCancelable(false).show(); return;
        }
        WebViewCompat.addWebMessageListener(web,"G2WNativeTransport",Collections.singleton(BridgePolicy.ORIGIN),
            (view,message,sourceOrigin,isMainFrame,reply)-> {
                if (!BridgePolicy.trusted(sourceOrigin.toString(),isMainFrame)
                        || !BridgePolicy.trusted(view.getUrl(),true)) return;
                String data=message.getData(); if(data==null||data.length()>400000)return;
                long page=generation;
                io.execute(()->handle(data,reply,page));
            });
        try(InputStream script=getAssets().open("native-share.js")) {
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();byte[] block=new byte[4096];int n;
            while((n=script.read(block))!=-1)buffer.write(block,0,n);
            String source=new String(buffer.toByteArray(),StandardCharsets.UTF_8);
            WebViewCompat.addDocumentStartJavaScript(web,source,Collections.singleton(BridgePolicy.ORIGIN));
        }catch(IOException error){showStatus("Could not load native sharing. Reinstall Mister Clothing.",false);return;}
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                if(BridgePolicy.trusted(request.getUrl().toString(),true))return false;
                if(request.isForMainFrame()&&"https".equals(request.getUrl().getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,request.getUrl()));}catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                if("POST".equals(request.getMethod())&&"/api/auth/logout".equals(request.getUrl().getPath())
                        &&BridgePolicy.trusted(request.getUrl().toString(),true))sessionBackup.clear();
                return null;
            }
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){
                generation++;io.execute(MainActivity.this::abortTransfer);
                if(BridgePolicy.trusted(url,true)&&"/login".equals(Uri.parse(url).getPath()))sessionBackup.clear();
            }
            @Override public void onPageCommitVisible(WebView view,String url){
                // Write the server-issued cookie as soon as the signed-in page is visible.
                if(BridgePolicy.trusted(url,true)&&"/stock".equals(Uri.parse(url).getPath())){
                    CookieManager cookies=CookieManager.getInstance();
                    cookies.flush();
                    sessionBackup.save(cookies);
                }
            }
            @Override public void onPageFinished(WebView view,String url){
                CookieManager.getInstance().flush(); showStatus("Android sharing ready · sign in and select your stock.",false);
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){
                if(request.isForMainFrame())showStatus("Could not load the portal. Check your connection and tap Reload.",false);
            }
            @Override public void onReceivedSslError(WebView view,android.webkit.SslErrorHandler handler,android.net.http.SslError error){
                handler.cancel();showStatus("Secure connection failed. Check your device time and connection.",false);
            }
        });
        io.execute(()->PhotoTransfer.cleanup(cacheRoot(),System.currentTimeMillis()));
        sessionBackup.restore(CookieManager.getInstance(),()->{if(!destroyed)web.loadUrl(BridgePolicy.ORIGIN);});
    }

    private File cacheRoot(){return new File(getCacheDir(),"g2w-share");}
    private void showStatus(String text,boolean preparing){
        if(!preparing&&(text.startsWith("Could not")||text.startsWith("Secure connection")))
            ui.post(()->{if(!destroyed)Toast.makeText(this,text,Toast.LENGTH_LONG).show();});
    }
    private void reply(JavaScriptReplyProxy proxy,String requestId,boolean ok,String value,String name){
        ui.post(()->{if(destroyed)return;try{
            JSONObject result=new JSONObject().put("id",requestId).put("ok",ok);
            if(ok)result.put("result",value);else result.put("error",new JSONObject().put("name",name).put("message",value));
            proxy.postMessage(result.toString());
        }catch(Exception ignored){}});
    }
    private void handle(String raw,JavaScriptReplyProxy proxy,long page){
        String id="";
        try{
            JSONObject message=new JSONObject(raw);id=message.getString("id");
            if(id.length()>100)throw new IOException("Invalid request");
            if(page!=generation||destroyed)throw new IOException("Page changed or preparation cancelled");
            String command=message.getString("command"),jobId=message.getString("jobId");
            if(command.equals("begin")){
                if(transfer!=null||chooserOpen)throw new IOException("Another share is already in progress");
                int count=message.getInt("count");String text=message.optString("text","");
                List<PhotoTransfer.ShareGroup> groups=new ArrayList<>();JSONArray manifest=message.optJSONArray("groups");
                if(manifest==null)groups.add(new PhotoTransfer.ShareGroup(0,count,text));
                else for(int i=0;i<manifest.length();i++){JSONObject group=manifest.getJSONObject(i);groups.add(new PhotoTransfer.ShareGroup(group.getInt("start"),group.getInt("count"),group.getString("text")));}
                transfer=new PhotoTransfer(cacheRoot(),jobId,count,message.getLong("bytes"),text,groups);
                Log.i("G2WShare","begin count="+transfer.expectedCount+" bytes="+transfer.expectedBytes);
                showStatus("Preparing "+transfer.expectedCount+" photos for Android…",true);
            }else{
                if(command.equals("abort")&&transfer==null){reply(proxy,id,true,"ok",null);return;}
                if(transfer==null||!transfer.jobId.equals(jobId))throw new InterruptedIOException("Share request expired or cancelled");
                switch(command){
                    case "file" -> transfer.startFile(message.getInt("index"),message.getLong("bytes"),message.getString("type"));
                    case "chunk" -> transfer.append(message.getLong("offset"),Base64.getDecoder().decode(message.getString("data")));
                    case "endFile" -> {transfer.endFile();showStatus("Prepared "+transfer.files.size()+" / "+transfer.expectedCount+" photos",true);}
                    case "abort" -> {abortTransfer();showStatus("Photo preparation cancelled.",false);}
                    case "finish" -> {
                        transfer.verifyComplete();PhotoTransfer completed=transfer;String request=id;
                        ui.post(()->openShare(completed,proxy,request,page));return;
                    }
                    default -> throw new IOException("Unknown native share request");
                }
            }
            reply(proxy,id,true,"ok",null);
        }catch(Exception error){
            // Never log payloads, descriptions, signed URLs or credentials.
            Log.e("G2WShare","Preparation failed: "+error.getClass().getSimpleName());
            // An unrelated duplicate request must not tear down the active transfer.
            try{JSONObject m=new JSONObject(raw);if(transfer!=null&&transfer.jobId.equals(m.optString("jobId")))abortTransfer();}catch(JSONException ignored){}
            showStatus("Could not prepare the share: "+safeMessage(error),false);
            reply(proxy,id,false,safeMessage(error),page!=generation||error instanceof InterruptedIOException?"AbortError":"Error");
        }
    }
    private String safeMessage(Exception error){
        return error instanceof IOException?error.getMessage():"Invalid photo transfer. Please retry.";
    }
    private void openShare(PhotoTransfer completed,JavaScriptReplyProxy proxy,String id,long page){
        if(destroyed||page!=generation||!BridgePolicy.trusted(web.getUrl(),true)){
            io.execute(this::abortTransfer);reply(proxy,id,false,"Page changed or preparation cancelled","AbortError");return;
        }
        try{
            shareQueue=completed;shareGroupIndex=0;chooserOpen=true;completed.markHandedOff();
            launchPreparedShare(completed);
            io.execute(()->{if(transfer==completed)transfer=null;});
            showStatus("Stock selection ready for sharing.",false);
            Log.i("G2WShare","chooser opened count="+completed.files.size());reply(proxy,id,true,"opened",null);
        }catch(Exception error){chooserOpen=false;io.execute(this::abortTransfer);showStatus("Could not open Android sharing. Please retry.",false);reply(proxy,id,false,"Could not open Android sharing","Error");}
    }
    static Intent createShareIntent(Context context,PhotoTransfer completed){
        ArrayList<Uri> uris=new ArrayList<>();
        for(File file:completed.files)uris.add(FileProvider.getUriForFile(context,context.getPackageName()+".photos",file));
        return createShareIntent(completed.text,uris);
    }
    protected void launchPreparedShare(PhotoTransfer completed){
        startActivityForResult(Intent.createChooser(createCaptionedShareIntent(this,completed),"Share all stock photos"),42);
    }
    static Intent createCaptionedShareIntent(Context context,PhotoTransfer completed){
        ArrayList<Uri> uris=new ArrayList<>();
        for(File file:completed.files)uris.add(FileProvider.getUriForFile(context,context.getPackageName()+".photos",file));
        return createShareIntent(captionsFor(completed),uris);
    }
    static ArrayList<String> captionsFor(PhotoTransfer completed){
        ArrayList<String> captions=new ArrayList<>(Collections.nCopies(completed.files.size(),""));
        for(PhotoTransfer.ShareGroup group:completed.groups)if(group.count>0)captions.set(group.start,group.text);
        return captions;
    }
    private void openNextShareGroup(){
        if(shareQueue==null||shareGroupIndex>=shareQueue.groups.size()){finishShareQueue();return;}
        PhotoTransfer.ShareGroup group=shareQueue.groups.get(shareGroupIndex);ArrayList<Uri> uris=new ArrayList<>();
        for(int i=group.start;i<group.start+group.count;i++)uris.add(FileProvider.getUriForFile(this,getPackageName()+".photos",shareQueue.files.get(i)));
        Intent intent=createShareIntent(group.text,uris);
        startActivityForResult(Intent.createChooser(intent,"Share stock "+(shareGroupIndex+1)+" of "+shareQueue.groups.size()),42);
    }
    protected void finishShareQueue(){
        PhotoTransfer completed=shareQueue;shareQueue=null;shareGroupIndex=0;chooserOpen=false;
        if(completed!=null)io.execute(()->{try{completed.close();}catch(IOException ignored){}});
        showStatus("All stock groups handed to Android. Check WhatsApp to confirm delivery.",false);
    }
    static Intent createShareIntent(String text,ArrayList<Uri> uris){
        Intent intent=new Intent(uris.size()>1?Intent.ACTION_SEND_MULTIPLE:Intent.ACTION_SEND);
        intent.setType(uris.isEmpty()?"text/plain":"image/*");intent.putExtra(Intent.EXTRA_TEXT,text);
        if(uris.size()>1)intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM,uris);
        else if(uris.size()==1)intent.putExtra(Intent.EXTRA_STREAM,uris.get(0));
        if(!uris.isEmpty()){
            ClipData clips=new ClipData("Stock photos",new String[]{"image/*"},new ClipData.Item(uris.get(0)));
            for(int i=1;i<uris.size();i++)clips.addItem(new ClipData.Item(uris.get(i)));
            intent.setClipData(clips);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }
        return intent;
    }
    static Intent createShareIntent(ArrayList<String> captions,ArrayList<Uri> uris){
        Intent intent=new Intent(uris.size()>1?Intent.ACTION_SEND_MULTIPLE:Intent.ACTION_SEND);
        intent.setType(uris.isEmpty()?"text/plain":"image/*");
        if(uris.size()>1)intent.putStringArrayListExtra(Intent.EXTRA_TEXT,captions);
        else if(!captions.isEmpty())intent.putExtra(Intent.EXTRA_TEXT,captions.get(0));
        if(uris.size()>1)intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM,uris);
        else if(uris.size()==1)intent.putExtra(Intent.EXTRA_STREAM,uris.get(0));
        if(!uris.isEmpty()){
            ClipData clips=new ClipData("Stock photos",new String[]{"image/*"},new ClipData.Item(uris.get(0)));
            for(int i=1;i<uris.size();i++)clips.addItem(new ClipData.Item(uris.get(i)));
            intent.setClipData(clips);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }
        return intent;
    }
    private void abortTransfer(){if(transfer!=null){try{transfer.close();}catch(IOException ignored){}transfer=null;}}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==42&&shareQueue!=null)finishShareQueue();
        if(request==43&&fileChooser!=null){
            ArrayList<Uri> selected=new ArrayList<>();
            if(result==RESULT_OK&&data!=null){
                if(data.getClipData()!=null)for(int i=0;i<data.getClipData().getItemCount();i++)selected.add(data.getClipData().getItemAt(i).getUri());
                else if(data.getData()!=null)selected.add(data.getData());
            }
            fileChooser.onReceiveValue(selected.isEmpty()?null:selected.toArray(new Uri[0]));fileChooser=null;
        }
    }
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onPause(){CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onStop(){CookieManager.getInstance().flush();super.onStop();}
    @Override protected void onDestroy(){destroyed=true;generation++;io.execute(this::abortTransfer);if(shareQueue!=null){try{shareQueue.close();}catch(IOException ignored){}shareQueue=null;}io.shutdown();if(fileChooser!=null)fileChooser.onReceiveValue(null);if(web!=null)web.destroy();super.onDestroy();}
}
