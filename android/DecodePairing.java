package app.studyatlas.shiji;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.LuminanceSource;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.EnumMap;
import java.util.Map;

/** Decodes on the phone, with bounded image dimensions and no network calls. */
final class DecodePairing {
    private static InputStream input(Context ctx,Uri album) throws Exception {
        return album==null ? new FileInputStream(PairingImage.file(ctx)) : ctx.getContentResolver().openInputStream(album);
    }
    static String decode(Context ctx,Uri source) throws Exception {
        BitmapFactory.Options opt=new BitmapFactory.Options();
        opt.inJustDecodeBounds=true;
        try(InputStream in=input(ctx,source)){BitmapFactory.decodeStream(in,null,opt);}
        if(opt.outWidth<32||opt.outHeight<32||opt.outWidth>30000||opt.outHeight>30000)return null;
        opt.inSampleSize=1;
        while(Math.max(opt.outWidth,opt.outHeight)/opt.inSampleSize>2000)opt.inSampleSize*=2;
        opt.inJustDecodeBounds=false;
        opt.inPreferredConfig=Bitmap.Config.ARGB_8888;
        Bitmap bmp;
        try(InputStream in=input(ctx,source)){bmp=BitmapFactory.decodeStream(in,null,opt);}
        if(bmp==null)return null;
        int w=bmp.getWidth(),h=bmp.getHeight();
        int[] colors = new int[w*h];
        try {bmp.getPixels(colors,0,w,0,0,w,h);} finally {bmp.recycle();}
        LuminanceSource luma=new RGBLuminanceSource(w,h,colors);
        Map<DecodeHintType,Object> hints=new EnumMap<>(DecodeHintType.class);
        hints.put(DecodeHintType.TRY_HARDER,Boolean.TRUE);
        return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(luma)),hints).getText();
    }
}
