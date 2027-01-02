package app.astra.board;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.*;
import android.view.*;
import android.content.pm.PackageManager;
import android.Manifest;
import android.hardware.*;
public class Main extends Activity implements SensorEventListener {
 SensorManager sensors;
 WideCamera wide;
 Sensor accel,gyro;
 float ax,ay,az;
 long lastShake;
 boolean sampled;
 public void onAccuracyChanged(Sensor sensor,int accuracy){}
 public void onSensorChanged(SensorEvent event){
  float x=event.values[0],y=event.values[1],z=event.values[2];
  boolean moving;
  if(event.sensor.getType()==Sensor.TYPE_GYROSCOPE){
   // Rotation around gravity can leave the accelerometer unchanged.
   moving=x*x+y*y+z*z>0.36f;
  }else{
   float dx=x-ax,dy=y-ay,dz=z-az;
   ax=x;ay=y;az=z;
   moving=sampled && dx*dx+dy*dy+dz*dz>2.25f;
   sampled=true;
  }
  long now=android.os.SystemClock.elapsedRealtime();
  if(moving && now-lastShake>150){
   lastShake=now;
   page.evaluateJavascript("window.cameraMoved?.()",null);
  }
 }
 private String pendingLog;
 private static final int SAVE_LOG=32;
 public final class LogWriter {
  @JavascriptInterface public void save(String json){
   if(json==null || json.length()>1000000)return;
   runOnUiThread(()->{
    if(pendingLog!=null || !page.getUrl().startsWith(origin))return;
    pendingLog=json;
    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
     .setType("application/json").putExtra(Intent.EXTRA_TITLE,"Knightspeed-"+System.currentTimeMillis()+".json");
    try{startActivityForResult(save,SAVE_LOG);}
    catch(Exception e){pendingLog=null;notifyLog("No file picker available");}
   });
  }
 }
 private void notifyLog(String message){
  android.widget.Toast.makeText(this,message,android.widget.Toast.LENGTH_SHORT).show();
 }
 protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request!=SAVE_LOG)return;
  String log=pendingLog;pendingLog=null;
  if(result!=RESULT_OK || data==null || data.getData()==null || log==null)return;
  new Thread(()->{
   try(java.io.OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
    out.write(log.getBytes("UTF-8"));
   }catch(Exception e){runOnUiThread(()->notifyLog("Could not save log"));return;}
   runOnUiThread(()->notifyLog("Tracking log saved"));
  }).start();
 }
 // Only the packaged app runs in this WebView. Keep the device key out of JS.
 private static final String SITE="https://knightspeed.carefulwasp1.chatgpt.site";
 private final java.util.concurrent.ExecutorService network=java.util.concurrent.Executors.newSingleThreadExecutor();
 public final class Cloud {
  private final android.content.SharedPreferences prefs=getSharedPreferences("cloud",MODE_PRIVATE);
  @JavascriptInterface public void haptic(String kind){
   runOnUiThread(()->{
    if(!page.hasWindowFocus() || !page.isShown()) return;
    if("move".equals(kind) && android.os.Build.VERSION.SDK_INT>=30
     && page.performHapticFeedback(HapticFeedbackConstants.CONFIRM)) return;
    page.performHapticFeedback("move".equals(kind)?
      HapticFeedbackConstants.VIRTUAL_KEY:HapticFeedbackConstants.KEYBOARD_TAP);
   });
  }
  @JavascriptInterface public String accountName(){return prefs.getString("name","");}
  @JavascriptInterface public boolean paired(){return prefs.contains("device");}
  @JavascriptInterface public void visit(){
   runOnUiThread(()->{
    try{startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(SITE+"/#account")));}
    catch(Exception err){notifyLog("Open Knightspeed in your browser");}
   });
  }
  @JavascriptInterface public void post(int id,String action,String data){
   if(data==null||data.length()>("report".equals(action)?430000:100000)||action==null||!action.matches("pair|guest|native-login|native-register|profile|privacy|report|game|unlink"))return;
   network.execute(()->{
    final boolean auth=action.startsWith("native-"), pair=auth||"pair".equals(action), open=pair||action.equals("guest");
    String message="Connection failed";
    javax.net.ssl.HttpsURLConnection c=null;
    try{
     String token=prefs.getString("device",null);
     if(!open&&token==null)throw new java.io.IOException();
     if("unlink".equals(action))prefs.edit().clear().commit();
     c=(javax.net.ssl.HttpsURLConnection)new java.net.URL(SITE+(open?"/api/"+action:"/api/device/"+action)).openConnection();
     c.setConnectTimeout(10000);c.setReadTimeout(15000);c.setInstanceFollowRedirects(false);
     c.setRequestMethod("POST");c.setDoOutput(true);c.setUseCaches(false);
     c.setRequestProperty("Content-Type","application/json");
     if(!open)c.setRequestProperty("X-Knight-Device",token);
     byte[] payload=data.getBytes("UTF-8");
     c.setFixedLengthStreamingMode(payload.length);
     try(java.io.OutputStream out=c.getOutputStream()){out.write(payload);}
     int code=c.getResponseCode();
     if(code==200){
      StringBuilder body=new StringBuilder();
      try(java.io.Reader in=new java.io.InputStreamReader(c.getInputStream(),"UTF-8")){
       int b;while((b=in.read())!=-1&&body.length()<1000)body.append((char)b);
      }
      org.json.JSONObject response=new org.json.JSONObject(body.toString());
      if(response.getBoolean("ok")){
       if(pair){
        String key=response.getString("key");
        if(!key.matches("[a-f0-9-]{72}")||!prefs.edit().putString("device",key).putString("name",auth?new org.json.JSONObject(data).optString("name",""):"").commit())throw new java.io.IOException();
       }
       if("profile".equals(action))prefs.edit().putString("name",response.getString("name")).commit();
       message="";
      }
     }else if(code==401){
      if(!open)prefs.edit().clear().commit();
      message=auth?"Check your username and password":pair?"Check the code or request a new one":"Pair your phone again";
     }else if(code==403)message="Sharing disabled";
     else if(code==409)message="Username unavailable";
     else if(code==429)message="Too many requests. Try later";
     else message="Could not save";
    }catch(Exception err){ /* No offline queue for camera data. */ }
    finally{if(c!=null)c.disconnect();}
    final String reply=org.json.JSONObject.quote(message);
    runOnUiThread(()->{if(!isDestroyed()&&page.getUrl()!=null&&page.getUrl().startsWith(origin))
     page.evaluateJavascript("window.ksReply?.("+id+","+reply+")",null);});
   });
  }
 }
 protected void onDestroy(){network.shutdownNow();super.onDestroy();}
 WebView page;
 PermissionRequest pending;
 static final String origin="https://appassets.androidplatform.net/";
 public void onCreate(Bundle state){
  super.onCreate(state);
  sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
  if(sensors!=null){
   accel=sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
   gyro=sensors.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
  }
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  page=new WebView(this);
  page.setHapticFeedbackEnabled(true);
  wide=new WideCamera(this);page.addJavascriptInterface(wide,"KnightLens");
  page.addJavascriptInterface(new Cloud(),"KnightCloud");
  page.addJavascriptInterface(new LogWriter(),"KnightLogs");
  android.widget.FrameLayout container=new android.widget.FrameLayout(this);
  container.addView(page);
  setContentView(container);
  page.setBackgroundColor(0xff242320);
  container.setOnApplyWindowInsetsListener((v,i)->{
   v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;
  });
  WebSettings s=page.getSettings();
  s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMediaPlaybackRequiresUserGesture(false);
  page.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String u=r.getUrl().toString();
    if(u.equals(origin+"wide-frame"))return wide.frame();
    if(u.startsWith(origin)) try{
     String n=r.getUrl().getPath().substring(1);
     String type=(n.endsWith(".onnx")||n.endsWith(".data"))?"application/octet-stream":n.endsWith(".js")?"application/javascript":n.endsWith(".wasm")?"application/wasm":n.endsWith(".png")?"image/png":n.endsWith(".woff2")?"font/woff2":n.endsWith(".css")?"text/css":"text/html";
     return new WebResourceResponse(type,null,getAssets().open(n));
    }catch(Exception e){}
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
  });
  page.setWebChromeClient(new WebChromeClient(){
   @Override public android.graphics.Bitmap getDefaultVideoPoster(){
    return android.graphics.Bitmap.createBitmap(1,1,android.graphics.Bitmap.Config.ARGB_8888);
   }
   public void onPermissionRequest(PermissionRequest r){
    if(!"https".equals(r.getOrigin().getScheme())||!"appassets.androidplatform.net".equals(r.getOrigin().getHost())||pending!=null){r.deny();return;}
    pending=r;
    if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED) resolve();
    else requestPermissions(new String[]{Manifest.permission.CAMERA},1);
   }
   public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
  });
  page.loadUrl(origin+"index.html");
 }
 void resolve(){
  if(pending==null)return;
  if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)
   pending.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
  else pending.deny();
  pending=null;
 }
 public void onRequestPermissionsResult(int code,String[] p,int[] result){resolve();}
 protected void onPause(){wide.foreground(false);if(sensors!=null)sensors.unregisterListener(this);sampled=false;if(pending==null)page.evaluateJavascript("window.suspendGame?.()",null);page.onPause();super.onPause();}
 protected void onResume(){
  super.onResume();
  wide.foreground(true);
  page.onResume();
  if(accel!=null)sensors.registerListener(this,accel,SensorManager.SENSOR_DELAY_GAME);
  if(gyro!=null)sensors.registerListener(this,gyro,SensorManager.SENSOR_DELAY_GAME);
 }
 public void onBackPressed(){page.evaluateJavascript("window.back?.()",v->{if(!"true".equals(v))moveTaskToBack(true);});}
}
