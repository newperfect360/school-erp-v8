package in.co.perfectedu.app;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

/** Read-only access to the PDF being shared. Not exported; Android grants one app one file at a time. */
public class ShareFiles extends ContentProvider {
    File file(Uri uri) { return new File(new File(getContext().getCacheDir(), "share"), new File(uri.getPath()).getName()); }
    public boolean onCreate() { return true; }
    public String getType(Uri uri) { return "application/pdf"; }
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(uri), 0x10000000); }
    public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
        String[] names = new String[2];
        names[0] = "_display_name";
        names[1] = "_size";
        Object[] row = new Object[2];
        row[0] = file(uri).getName();
        row[1] = Integer.valueOf((int) file(uri).length());
        MatrixCursor cursor = new MatrixCursor(names);
        cursor.addRow(row);
        return cursor;
    }
    public Uri insert(Uri uri, ContentValues values) { return null; }
    public int update(Uri uri, ContentValues values, String where, String[] args) { return 0; }
    public int delete(Uri uri, String where, String[] args) { return 0; }
}
