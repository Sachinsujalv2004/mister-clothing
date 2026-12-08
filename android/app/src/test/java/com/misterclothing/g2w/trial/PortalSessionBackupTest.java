package com.misterclothing.g2w.trial;

import org.junit.Test;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class PortalSessionBackupTest {
    @Test public void extractsOnlyThePortalSessionToken() {
        String token = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdef_";
        assertEquals(token, PortalSessionBackup.sessionToken("other=1; g2w_session=" + token + "; lang=en"));
        assertNull(PortalSessionBackup.sessionToken("other=" + token));
        assertNull(PortalSessionBackup.sessionToken("g2w_session=invalid"));
        assertNull(PortalSessionBackup.sessionToken(null));
    }

    @Test public void backupExpiresAndRejectsAClockRollback() {
        long saved = 1_000_000;
        assertEquals(43_200, PortalSessionBackup.remainingSeconds(saved, saved));
        assertEquals(60, PortalSessionBackup.remainingSeconds(saved, saved + 43_140_000));
        assertEquals(0, PortalSessionBackup.remainingSeconds(saved, saved + 43_200_000));
        assertEquals(0, PortalSessionBackup.remainingSeconds(saved, saved - 1));
    }
}
