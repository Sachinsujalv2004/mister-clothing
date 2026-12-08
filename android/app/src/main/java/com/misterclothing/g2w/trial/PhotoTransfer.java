package com.misterclothing.g2w.trial;

import java.io.*;
import java.util.*;

/** Ordered, bounded-memory transfer. No caller-supplied file paths are used. */
final class PhotoTransfer implements Closeable {
    static final class ShareGroup {
        final int start, count;
        final String text;
        ShareGroup(int start, int count, String text) { this.start=start; this.count=count; this.text=text; }
    }
    static final long RETENTION_MS = 24L * 60 * 60 * 1000;
    static final long DISK_RESERVE = 32L * 1024 * 1024;
    final File directory;
    final String jobId, text;
    final int expectedCount;
    final long expectedBytes;
    final List<File> files = new ArrayList<>();
    final List<ShareGroup> groups;
    private FileOutputStream output;
    private long currentExpected, currentBytes, totalBytes;
    private boolean handedOff;

    PhotoTransfer(File root, String jobId, int count, long bytes, String text) throws IOException {
        this(root,jobId,count,bytes,text,Collections.singletonList(new ShareGroup(0,count,text)));
    }
    PhotoTransfer(File root, String jobId, int count, long bytes, String text, List<ShareGroup> groups) throws IOException {
        if (!jobId.matches("[a-f0-9-]{36}") || count < 0 || count > 1000 || bytes < 0 || text.length() > 100000
                || (count == 0 && (bytes != 0 || text.isEmpty()))) throw new IOException("Invalid share request");
        if (groups == null || groups.isEmpty() || groups.size() > 250) throw new IOException("Invalid stock groups");
        int next=0;
        for (ShareGroup group:groups) {
            if (group.start!=next || group.count<0 || group.start+group.count>count || group.text==null || group.text.isEmpty()
                    || group.text.length()>100000) throw new IOException("Invalid stock groups");
            next+=group.count;
        }
        if(next!=count)throw new IOException("Invalid stock groups");
        if (!root.isDirectory() && !root.mkdirs()) throw new IOException("Could not create photo cache");
        if (bytes > Math.max(0, root.getUsableSpace() - DISK_RESERVE)) throw new IOException("Not enough storage for these photos");
        this.directory = new File(root, jobId);
        if (!directory.mkdir()) throw new IOException("Share request already exists");
        this.jobId = jobId; this.expectedCount = count; this.expectedBytes = bytes; this.text = text;
        this.groups=Collections.unmodifiableList(new ArrayList<>(groups));
    }
    void startFile(int index, long bytes, String type) throws IOException {
        if (output != null || index != files.size() || index >= expectedCount || bytes < 1
                || bytes > expectedBytes - totalBytes) throw new IOException("Invalid photo sequence");
        String extension = switch (type) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> throw new IOException("Unsupported photo format");
        };
        File file = new File(directory, String.format(Locale.ROOT, "%04d.%s", index + 1, extension));
        output = new FileOutputStream(file); files.add(file); currentExpected = bytes; currentBytes = 0;
    }
    void append(long offset, byte[] chunk) throws IOException {
        if (output == null || offset != currentBytes || chunk.length == 0 || chunk.length > 192 * 1024
                || chunk.length > currentExpected - currentBytes) throw new IOException("Invalid photo chunk");
        if (directory.getUsableSpace() < DISK_RESERVE + chunk.length) throw new IOException("Not enough storage for these photos");
        output.write(chunk); currentBytes += chunk.length; totalBytes += chunk.length;
    }
    void endFile() throws IOException {
        if (output == null || currentBytes != currentExpected) throw new IOException("Photo transfer is incomplete");
        output.close(); output = null;
    }
    void verifyComplete() throws IOException {
        if (output != null || files.size() != expectedCount || totalBytes != expectedBytes)
            throw new IOException("Photo selection is incomplete");
    }
    void markHandedOff() { handedOff = true; }
    @Override public void close() throws IOException {
        if (output != null) { output.close(); output = null; }
        if (!handedOff) deleteTree(directory);
    }
    static void cleanup(File root, long now) {
        File[] entries = root.listFiles(); if (entries == null) return;
        for (File entry : entries) if (entry.lastModified() < now - RETENTION_MS) deleteTree(entry);
    }
    private static void deleteTree(File file) {
        File[] entries = file.listFiles(); if (entries != null) for (File child : entries) deleteTree(child);
        if (!file.delete() && file.exists()) file.deleteOnExit();
    }
}
