package com.misterclothing.g2w.trial;

import android.content.*;
import android.net.Uri;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import java.io.File;
import java.util.*;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=35)
public class ShareIntentTest {
    @Test public void handsAll59PhotoUrisAndCompleteTextToAndroid() throws Exception {
        Context context=RuntimeEnvironment.getApplication();
        File root=new File(context.getCacheDir(),"g2w-share");
        try(PhotoTransfer transfer=new PhotoTransfer(root,UUID.randomUUID().toString(),59,59,"Original description ₹890")){
            for(int i=0;i<59;i++){transfer.startFile(i,1,"image/png");transfer.append(0,new byte[]{1});transfer.endFile();}
            transfer.verifyComplete();
            // AndroidX FileProvider uses Android '/' canonical paths, which do
            // not match JVM Windows '\\' paths. Verify the Android intent with
            // explicit content URIs here; actual URI reading is a phone test.
            ArrayList<Uri> ordered=new ArrayList<>();
            for(File file:transfer.files)ordered.add(Uri.parse("content://"+context.getPackageName()+".photos/photos/"+transfer.jobId+"/"+file.getName()));
            Intent intent=MainActivity.createShareIntent(transfer.text,ordered);
            assertEquals(Intent.ACTION_SEND_MULTIPLE,intent.getAction());
            ArrayList<Uri> uris=intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            assertEquals(59,uris.size());assertEquals(59,intent.getClipData().getItemCount());
            assertEquals("Original description ₹890",intent.getStringExtra(Intent.EXTRA_TEXT));
            assertTrue((intent.getFlags()&Intent.FLAG_GRANT_READ_URI_PERMISSION)!=0);
            for(int i=0;i<59;i++){
                assertEquals("content",uris.get(i).getScheme());
                assertTrue(uris.get(i).toString().endsWith(String.format(Locale.ROOT,"%04d.png",i+1)));
            }
        }
    }
    @Test public void providerExposesOnlyDedicatedCacheWithReadGrants() throws Exception {
        Context context=RuntimeEnvironment.getApplication();
        android.content.pm.ProviderInfo provider=context.getPackageManager().resolveContentProvider(context.getPackageName()+".photos",android.content.pm.PackageManager.GET_META_DATA);
        assertNotNull(provider);assertFalse(provider.exported);assertTrue(provider.grantUriPermissions);
        android.content.res.XmlResourceParser paths=provider.loadXmlMetaData(context.getPackageManager(),"android.support.FILE_PROVIDER_PATHS");
        int cachePaths=0;
        while(paths.next()!=org.xmlpull.v1.XmlPullParser.END_DOCUMENT){
            if(paths.getEventType()==org.xmlpull.v1.XmlPullParser.START_TAG&&!paths.getName().equals("paths")){
                assertEquals("cache-path",paths.getName());assertEquals("g2w-share/",paths.getAttributeValue(null,"path"));cachePaths++;
            }
        }
        paths.close();assertEquals(1,cachePaths);
    }
    @Test public void preservesStockGroupBoundariesAndDescriptions() throws Exception {
        Context context=RuntimeEnvironment.getApplication();File root=new File(context.getCacheDir(),"g2w-share");
        List<PhotoTransfer.ShareGroup> groups=Arrays.asList(new PhotoTransfer.ShareGroup(0,2,"Stock A"),new PhotoTransfer.ShareGroup(2,3,"Stock B"));
        try(PhotoTransfer transfer=new PhotoTransfer(root,UUID.randomUUID().toString(),5,5,"Combined",groups)){
            for(int i=0;i<5;i++){transfer.startFile(i,1,"image/jpeg");transfer.append(0,new byte[]{1});transfer.endFile();}
            transfer.verifyComplete();assertEquals(2,transfer.groups.size());assertEquals(2,transfer.groups.get(0).count);
            assertEquals("Stock A",transfer.groups.get(0).text);assertEquals(2,transfer.groups.get(1).start);
            assertEquals(3,transfer.groups.get(1).count);assertEquals("Stock B",transfer.groups.get(1).text);
        }
    }
    @Test public void createsOneAlbumWithDescriptionsOnEachStocksFirstPhoto() throws Exception {
        Context context=RuntimeEnvironment.getApplication();File root=new File(context.getCacheDir(),"g2w-share");
        List<PhotoTransfer.ShareGroup> groups=Arrays.asList(new PhotoTransfer.ShareGroup(0,2,"Stock A description"),new PhotoTransfer.ShareGroup(2,3,"Stock B description"));
        try(PhotoTransfer transfer=new PhotoTransfer(root,UUID.randomUUID().toString(),5,5,"Combined",groups)){
            for(int i=0;i<5;i++){transfer.startFile(i,1,"image/jpeg");transfer.append(0,new byte[]{1});transfer.endFile();}
            ArrayList<String> captions=MainActivity.captionsFor(transfer);
            assertEquals(Arrays.asList("Stock A description","","Stock B description","",""),captions);
            ArrayList<Uri> uris=new ArrayList<>();for(int i=0;i<5;i++)uris.add(Uri.parse("content://test/"+i));
            Intent intent=MainActivity.createShareIntent(captions,uris);
            assertEquals(Intent.ACTION_SEND_MULTIPLE,intent.getAction());
            assertEquals(captions,intent.getStringArrayListExtra(Intent.EXTRA_TEXT));
            assertEquals(5,intent.<Uri>getParcelableArrayListExtra(Intent.EXTRA_STREAM).size());
        }
    }
}
