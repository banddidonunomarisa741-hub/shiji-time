package app.studyatlas.shiji;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.UUID;

/** Single-use, temporary private camera output. No directory listing or general file sharing. */
public final class PairingImage extends ContentProvider {
    private static final String AUTH="app.studyatlas.shiji.qr";
    private static volatile Uri active;
    static Uri begin(Context c) {
        clear(c);
        active = new Uri.Builder().scheme("content").authority(AUTH)
            .appendPath(UUID.randomUUID().toString()).appendPath("code.jpg").build();
        return active;
    }
    static File file(Context c) {return new File(c.getCacheDir(),"qr-capture.jpg");}
    static void clear(Context c) {
        Uri current=active;
        active=null;
        if(current!=null)c.revokeUriPermission(current,android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION|android.content.Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        file(c).delete();
    }
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri u){return u.equals(active)?"image/jpeg":null;}
    @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{
        if(!u.equals(active))throw new FileNotFoundException();
        int flags=ParcelFileDescriptor.parseMode(mode);
        return ParcelFileDescriptor.open(file(getContext()),flags);
    }
    @Override public Cursor query(Uri u,String[] cols,String select,String[] args,String order){
        if(!u.equals(active))return null;
        String[] names=cols!=null?cols:new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor cursor=new MatrixCursor(names);
        MatrixCursor.RowBuilder row=cursor.newRow();
        for(String k:names){
            if(OpenableColumns.DISPLAY_NAME.equals(k))row.add("code.jpg");
            else if(OpenableColumns.SIZE.equals(k))row.add(file(getContext()).length());
            else row.add(null);
        }
        return cursor;
    }
    @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    @Override public int update(Uri u,ContentValues v,String q,String[] a){throw new UnsupportedOperationException();}
    @Override public int delete(Uri u,String q,String[] a){throw new UnsupportedOperationException();}
}
