package com.misterclothing.g2w.trial;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class AssistedRecipientTest {
    @Test public void acceptsOnlyACompleteInternationalNumber() {
        assertEquals("+919876543210", StockShareService.phone("+91 98765-43210"));
        assertEquals("", StockShareService.phone("Alex"));
        assertEquals("", StockShareService.phone("Alex +91 9876543210"));
        assertEquals("", StockShareService.phone("+91 9876543210, +91 8765432109"));
        assertEquals("", StockShareService.phone(null));
    }
}
