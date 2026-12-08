package com.misterclothing.g2w.trial;

import org.junit.*;
import org.junit.rules.TemporaryFolder;
import java.io.*;
import static org.junit.Assert.*;

public class PhotoTransferTest {
    @Rule public TemporaryFolder temp=new TemporaryFolder();
    private PhotoTransfer create(int count) throws IOException {
        return new PhotoTransfer(temp.newFolder(),java.util.UUID.randomUUID().toString(),count,count*3L,"Full customer description ₹890");
    }
    @Test public void preservesAllPhotosAndOrder() throws Exception {
        for(int count:new int[]{1,10,11,59})try(PhotoTransfer transfer=create(count)){
            for(int i=0;i<count;i++){
                transfer.startFile(i,3,"image/jpeg");transfer.append(0,new byte[]{(byte)i,1,2});transfer.endFile();
            }
            transfer.verifyComplete();assertEquals(count,transfer.files.size());
            for(int i=0;i<count;i++){
                assertEquals(String.format(java.util.Locale.ROOT,"%04d.jpg",i+1),transfer.files.get(i).getName());
                assertEquals((byte)i,java.nio.file.Files.readAllBytes(transfer.files.get(i).toPath())[0]);
            }
            assertEquals("Full customer description ₹890",transfer.text);
        }
    }
    @Test public void rejectsIncompletePhotosAndOutOfOrderChunks() throws Exception {
        try(PhotoTransfer transfer=create(1)){
            transfer.startFile(0,3,"image/jpeg");
            assertThrows(IOException.class,()->transfer.append(1,new byte[]{1}));
            assertThrows(IOException.class,transfer::endFile);
            assertThrows(IOException.class,transfer::verifyComplete);
        }
    }
    @Test public void cancellationDeletesOnlyUnsentJob() throws Exception {
        PhotoTransfer cancelled=create(1);File cache=cancelled.directory;cancelled.close();assertFalse(cache.exists());
        PhotoTransfer shared=create(0);shared.markHandedOff();shared.close();assertTrue(shared.directory.exists());
        PhotoTransfer.cleanup(shared.directory.getParentFile(),System.currentTimeMillis()+PhotoTransfer.RETENTION_MS+10000);
        assertFalse(shared.directory.exists());
    }
    @Test public void rejectsInvalidPathsFormatsAndDiskExhaustion() throws Exception {
        assertThrows(IOException.class,()->new PhotoTransfer(temp.newFolder(),"../../outside",1,3,"text"));
        try(PhotoTransfer transfer=create(1)){assertThrows(IOException.class,()->transfer.startFile(0,3,"application/pdf"));}
        assertThrows(IOException.class,()->new PhotoTransfer(temp.newFolder(),java.util.UUID.randomUUID().toString(),1,Long.MAX_VALUE,"text"));
    }
    @Test public void restrictsBridgeToExactHttpsOriginAndMainFrame(){
        assertTrue(BridgePolicy.trusted("https://mister-clothing.vercel.app/stock",true));
        assertFalse(BridgePolicy.trusted("https://mister-clothing.vercel.app",false));
        assertFalse(BridgePolicy.trusted("https://mister-clothing.vercel.app.attacker.com",true));
        assertFalse(BridgePolicy.trusted("http://mister-clothing.vercel.app",true));
        assertFalse(BridgePolicy.trusted("https://mister-clothing.vercel.app:444",true));
        assertFalse(BridgePolicy.trusted("https://attacker@mister-clothing.vercel.app",true));
    }
}
