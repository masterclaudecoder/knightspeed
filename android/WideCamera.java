package app.astra.board;

import android.app.Activity;
import android.content.Context;
import android.graphics.*;
import android.hardware.camera2.*;
import android.media.Image;
import android.media.ImageReader;
import android.os.*;
import android.util.*;
import android.webkit.*;
import java.util.Collections;
import java.io.*;
import java.nio.ByteBuffer;

// Only used below 1x when WebView exposes no hardware zoom. Keep one
// in-memory frame, never a queue of frames that could lag behind the game.
final class WideCamera {
 private final Activity host;
 private final CameraManager manager;
 private volatile Session active;
 private String selected;
 private float minimum=1;
 private boolean logical;
 private volatile boolean foreground;
 WideCamera(Activity activity){
  host=activity;
  manager=(CameraManager)host.getSystemService(Context.CAMERA_SERVICE);
 }
 void foreground(boolean on){foreground=on;if(!on)stop();}
 @JavascriptInterface public synchronized double minimum(){
  if(!foreground || host.checkSelfPermission("android.permission.CAMERA")!=0)return 1;
  if(selected!=null)return Math.ceil(minimum*100)/100;
  try {
   float normal=0, widest=0;
   String separate=null;
   for(String id:manager.getCameraIdList()){
    CameraCharacteristics info=manager.getCameraCharacteristics(id);
    if(!Integer.valueOf(CameraCharacteristics.LENS_FACING_BACK).equals(info.get(CameraCharacteristics.LENS_FACING)))continue;
    if(Build.VERSION.SDK_INT>=30){
     Range<Float> range=info.get(CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE);
     if(range!=null && range.getLower()<.97f){
      selected=id; logical=true; minimum=range.getLower();
      return Math.ceil(minimum*100)/100;
     }
    }
    SizeF size=info.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
    float[] lenses=info.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
    if(size==null || lenses==null || lenses.length==0 || lenses[0]<=0)continue;
    float field=size.getWidth()/lenses[0];
    if(normal==0)normal=field;
    if(field>widest){widest=field;separate=id;}
   }
   if(normal>0 && widest>normal*1.25f){
    minimum=normal/widest; selected=separate;
   }
  } catch(Exception ignored){}
  return Math.ceil(minimum*100)/100;
 }
 @JavascriptInterface public synchronized int start(){
  stop();
  if(minimum()>=1 || !foreground)return -1;
  try{
   Session next=new Session();
   active=next;
   next.handler.post(next::open);
   return next.rotation;
  }catch(Exception e){return -1;}
 }
 @JavascriptInterface public synchronized void stop(){
  Session s=active;
  active=null;
  if(s!=null)s.handler.post(s::release);
 }
 WebResourceResponse frame(){
  Session s=active;
  byte[] data=s==null?null:s.latest.getAndSet(null);
  return new WebResourceResponse("image/jpeg",null,data==null?204:200,data==null?"No Content":"OK",
    Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data==null?new byte[0]:data));
 }
 private final class Session extends CameraDevice.StateCallback {
  final HandlerThread thread=new HandlerThread("Wide lens");
  final Handler handler;
  final int rotation;
  final Size size;
  final java.util.concurrent.atomic.AtomicReference<byte[]> latest=new java.util.concurrent.atomic.AtomicReference<>();
  boolean opening;
  CameraDevice camera;
  ImageReader reader;
  byte[] pixels;
  Session() throws Exception {
   CameraCharacteristics info=manager.getCameraCharacteristics(selected);
   rotation=(info.get(CameraCharacteristics.SENSOR_ORIENTATION)-host.getWindowManager().getDefaultDisplay().getRotation()*90+360)%360;
   Size best=null;
   for(Size s:info.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP).getOutputSizes(ImageFormat.YUV_420_888)){
    if(s.getWidth()>1280 || s.getHeight()>960)continue;
    if(best==null || Math.abs(960-s.getWidth())<Math.abs(960-best.getWidth()) ||
      (best.getWidth()==s.getWidth() && s.getHeight()>best.getHeight()))best=s;
   }
   if(best==null)throw new IOException();
   size=best;
   thread.start();handler=new Handler(thread.getLooper());
  }
  void open(){
   if(this!=active)return;
   try{opening=true;manager.openCamera(selected,this,handler);}catch(Exception e){opening=false;release();}
  }
  void release(){
   if(camera!=null){camera.close();camera=null;}
   if(reader!=null){reader.close();reader=null;}
   latest.set(null);
   if(!opening)thread.quitSafely();
  }
  public void onError(CameraDevice device,int error){opening=false;device.close();release();}
  public void onDisconnected(CameraDevice device){opening=false;device.close();release();}
  public void onOpened(CameraDevice device){
   opening=false;camera=device;
   if(active!=this){release();return;}
   try{
    reader=ImageReader.newInstance(size.getWidth(),size.getHeight(),ImageFormat.YUV_420_888,3);
    reader.setOnImageAvailableListener(this::read,handler);
    final CaptureRequest.Builder request=device.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
    if(logical && Build.VERSION.SDK_INT>=30)request.set(CaptureRequest.CONTROL_ZOOM_RATIO,minimum);
    request.addTarget(reader.getSurface());
    device.createCaptureSession(Collections.singletonList(reader.getSurface()),new CameraCaptureSession.StateCallback(){
     public void onConfigured(CameraCaptureSession session){
      if(active!=Session.this){session.close();return;}
      try{session.setRepeatingRequest(request.build(),null,handler);}catch(Exception e){release();}
     }
     public void onConfigureFailed(CameraCaptureSession session){release();}
    },handler);
   }catch(Exception e){release();}
  }
  void read(ImageReader source){
   if(active!=this || reader!=source)return;
   try(Image image=source.acquireLatestImage()){
    if(image==null || latest.get()!=null)return;
    int w=image.getWidth(),h=image.getHeight();
    if(pixels==null)pixels=new byte[w*h*3/2];
    Image.Plane[] planes=image.getPlanes();
    for(int k=0;k<3;k++){
     ByteBuffer b=planes[k].getBuffer();
     int start=b.position(),stride=planes[k].getRowStride(),step=planes[k].getPixelStride();
     int rows=k==0?h:h/2;
     for(int y=0;y<rows;y++){
      int row=start+y*stride;
      if(k==0){b.position(row);b.get(pixels,y*w,w);}
      else{
       int off=w*h+y*w+(2-k);
       for(int x=0;x<w/2;x++)pixels[off+x*2]=b.get(row+x*step);
      }
     }
    }
    ByteArrayOutputStream out=new ByteArrayOutputStream(80000);
    if(new YuvImage(pixels,ImageFormat.NV21,w,h,null).compressToJpeg(new Rect(0,0,w,h),88,out))latest.set(out.toByteArray());
   }catch(RuntimeException ignored){}
  }
 }
}
