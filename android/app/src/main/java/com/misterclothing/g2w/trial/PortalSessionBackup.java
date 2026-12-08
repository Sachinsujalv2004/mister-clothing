package com.misterclothing.g2w.trial;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.CookieManager;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class PortalSessionBackup {
    private static final String COOKIE = "g2w_session";
    private static final String ALIAS = "mister-portal-session-v1";
    private static final String ENTRY = "encrypted_session";
    private static final long SESSION_MS = TimeUnit.HOURS.toMillis(12);
    private static final int IV_BYTES = 12;
    private final SharedPreferences preferences;

    PortalSessionBackup(Context context) {
        preferences = context.getSharedPreferences("portal_session", Context.MODE_PRIVATE);
    }

    static String sessionToken(String cookies) {
        if (cookies == null) return null;
        String prefix = COOKIE + "=";
        for (String cookie : cookies.split(";")) {
            String value = cookie.trim();
            if (value.startsWith(prefix)) {
                String token = value.substring(prefix.length());
                return token.matches("[A-Za-z0-9_-]{43}") ? token : null;
            }
        }
        return null;
    }

    synchronized void save(CookieManager cookies) {
        String token = sessionToken(cookies.getCookie(BridgePolicy.ORIGIN));
        if (token == null) return;
        try {
            Session previous = read();
            // Seeing the same token again never resets its backup lifetime.
            if (previous != null && token.equals(previous.token)) return;
            ByteBuffer payload = ByteBuffer.allocate(Long.BYTES + token.length())
                .putLong(System.currentTimeMillis()).put(token.getBytes(StandardCharsets.US_ASCII));
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            byte[] ciphertext = cipher.doFinal(payload.array());
            byte[] sealed = ByteBuffer.allocate(IV_BYTES + ciphertext.length)
                .put(cipher.getIV()).put(ciphertext).array();
            preferences.edit().putString(ENTRY, Base64.encodeToString(sealed, Base64.NO_WRAP)).commit();
        } catch (GeneralSecurityException | IOException | RuntimeException error) {
            clear();
        }
    }

    synchronized void restore(CookieManager cookies, Runnable loadPortal) {
        if (sessionToken(cookies.getCookie(BridgePolicy.ORIGIN)) == null) {
            try {
                Session backup = read();
                if (backup != null) {
                    long remaining = remainingSeconds(backup.savedAt, System.currentTimeMillis());
                    if (remaining > 0) {
                        cookies.setCookie(BridgePolicy.ORIGIN, COOKIE + "=" + backup.token +
                            "; Path=/; Max-Age=" + remaining + "; Secure; HttpOnly; SameSite=Lax",
                            accepted -> {
                                if (Boolean.TRUE.equals(accepted)) cookies.flush();
                                loadPortal.run();
                            });
                        return;
                    }
                    clear();
                }
            } catch (GeneralSecurityException | IOException | RuntimeException error) {
                clear();
            }
        }
        loadPortal.run();
    }

    static long remainingSeconds(long savedAt, long now) {
        if (savedAt <= 0 || now < savedAt) return 0;
        return Math.max(0, (SESSION_MS - (now - savedAt)) / 1000);
    }

    synchronized void clear() {
        if (preferences.contains(ENTRY)) preferences.edit().remove(ENTRY).commit();
    }

    private Session read() throws GeneralSecurityException, IOException {
        String encoded = preferences.getString(ENTRY, null);
        if (encoded == null) return null;
        byte[] sealed = Base64.decode(encoded, Base64.NO_WRAP);
        if (sealed.length != IV_BYTES + Long.BYTES + 43 + 16) throw new GeneralSecurityException("Invalid session backup");
        ByteBuffer input = ByteBuffer.wrap(sealed);
        byte[] iv = new byte[IV_BYTES];
        input.get(iv);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, iv));
        ByteBuffer payload = ByteBuffer.wrap(cipher.doFinal(sealed, IV_BYTES, input.remaining()));
        long savedAt = payload.getLong();
        byte[] token = new byte[payload.remaining()];
        payload.get(token);
        return new Session(new String(token, StandardCharsets.US_ASCII), savedAt);
    }

    private SecretKey key(boolean create) throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey existing = (SecretKey) store.getKey(ALIAS, null);
        if (existing != null) return existing;
        if (!create) throw new GeneralSecurityException("Missing session key");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build());
        return generator.generateKey();
    }

    private record Session(String token, long savedAt) {}
}
