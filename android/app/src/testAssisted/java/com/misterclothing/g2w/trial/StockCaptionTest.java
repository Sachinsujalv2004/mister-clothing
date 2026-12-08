package com.misterclothing.g2w.trial;

import android.content.Intent;
import android.net.Uri;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class StockCaptionTest {
    @Test public void normalizesContactNumbersAndSkipsExtensions() {
        assertEquals("+919876543210", ContactPicker.internationalNumber(null, "98765 43210", "IN"));
        assertEquals("+442079460958", ContactPicker.internationalNumber("+442079460958", "020 7946 0958", "IN"));
        assertEquals("+442079460958", ContactPicker.internationalNumber(null, "+44 20 7946 0958", "IN"));
        assertEquals("", ContactPicker.internationalNumber(null, "+44 20 7946 0958,123", "GB"));
    }

    @Test public void eachMultiPhotoStockSharesOnlyItsOwnOrderedUris() {
        for (String stock : Arrays.asList("A", "B")) {
            ArrayList<Uri> photos = new ArrayList<>();
            for (int i = 0; i < 4; i++) photos.add(Uri.parse("content://test/" + stock + "/" + i));
            Intent intent = AssistedActivity.createStockIntent("Description " + stock, photos);
            assertEquals(Intent.ACTION_SEND_MULTIPLE, intent.getAction());
            assertFalse(intent.hasExtra(Intent.EXTRA_TEXT));
            assertEquals(photos, intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM));
            assertEquals(photos.size(), intent.getClipData().getItemCount());
            for (int i = 0; i < photos.size(); i++) {
                assertEquals(photos.get(i), intent.getClipData().getItemAt(i).getUri());
                assertNull(intent.getClipData().getItemAt(i).getText());
            }
        }
    }

    @Test public void singlePhotoAndTextOnlyStocksKeepTheirDescription() {
        ArrayList<Uri> photos = new ArrayList<>();
        assertEquals("A", AssistedActivity.createStockIntent("A", photos).getStringExtra(Intent.EXTRA_TEXT));
        photos.add(Uri.parse("content://test/B"));
        Intent single = AssistedActivity.createStockIntent("B", photos);
        assertEquals(Intent.ACTION_SEND, single.getAction());
        assertEquals("B", single.getStringExtra(Intent.EXTRA_TEXT));
    }

    @Test public void entersCaptionOnlyOncePerStockAndWaitsForMatchingReadback() {
        StockShareService service = new StockShareService();
        for (String description : Arrays.asList("Stock A description", "Stock B description")) {
            service.arm("+919876543210", description, true);
            AccessibilityNodeInfo input = AccessibilityNodeInfo.obtain();
            input.setEditable(true);
            input.setEnabled(true);
            AccessibilityNodeInfo send = AccessibilityNodeInfo.obtain();
            send.setClickable(true);
            send.setEnabled(true);
            shadowOf(input).setOnPerformActionListener((action, args) -> {
                assertEquals(description, args.getCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE));
                return true;
            });
            shadowOf(send).setOnPerformActionListener((action, args) -> true);
            input.setText(description);
            service.processCaption(input, send);
            assertFalse(service.sendClicked());
            input.setText("");
            service.processCaption(input, send);
            service.processCaption(input, send);
            assertEquals(Collections.singletonList(AccessibilityNodeInfo.ACTION_SET_TEXT), shadowOf(input).getPerformedActions());
            input.setText("partial");
            service.processCaption(input, send);
            assertFalse(service.sendClicked());
            input.setText(description);
            service.processCaption(input, send);
            service.processCaption(input, send);
            assertEquals(Collections.singletonList(AccessibilityNodeInfo.ACTION_CLICK), shadowOf(send).getPerformedActions());
            service.clear();
        }
    }

    @Test public void fillsCaptionWithoutPermissionToClickSend() {
        StockShareService service = new StockShareService();
        service.arm(null, "Stock description", true);
        AccessibilityNodeInfo input = AccessibilityNodeInfo.obtain();
        input.setEditable(true);
        input.setEnabled(true);
        input.setText("Add a caption…");
        input.setHintText("Add a caption…");
        shadowOf(input).setOnPerformActionListener((action, args) -> {
            assertEquals("Stock description", args.getCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE));
            return true;
        });
        service.processCaption(input, null);
        assertEquals(Collections.singletonList(AccessibilityNodeInfo.ACTION_SET_TEXT), shadowOf(input).getPerformedActions());
        input.setText("Stock description");
        service.processCaption(input, null);
        assertFalse(service.sendClicked());
        service.clear();
    }

    @Test public void findsUniqueVisibleCaptionEditorUsingHintOrResourceId() {
        AccessibilityNodeInfo root = AccessibilityNodeInfo.obtain();
        AccessibilityNodeInfo chat = AccessibilityNodeInfo.obtain();
        chat.setEditable(true);
        chat.setEnabled(true);
        chat.setVisibleToUser(true);
        chat.setHintText("Message");
        shadowOf(root).addChild(chat);
        assertNull(StockShareService.captionEditor(root));
        AccessibilityNodeInfo input = AccessibilityNodeInfo.obtain();
        input.setEditable(true);
        input.setEnabled(true);
        input.setVisibleToUser(true);
        input.setHintText("Add a caption…");
        shadowOf(root).addChild(input);
        assertEquals("Add a caption…", StockShareService.captionEditor(root).getHintText());
        chat.setViewIdResourceName("com.whatsapp:id/media_caption_input");
        AccessibilityNodeInfo ambiguous = AccessibilityNodeInfo.obtain();
        shadowOf(ambiguous).addChild(input);
        shadowOf(ambiguous).addChild(chat);
        assertNull(StockShareService.captionEditor(ambiguous));
        input.setVisibleToUser(false);
        AccessibilityNodeInfo oneVisible = AccessibilityNodeInfo.obtain();
        shadowOf(oneVisible).addChild(input);
        shadowOf(oneVisible).addChild(chat);
        assertEquals("com.whatsapp:id/media_caption_input", StockShareService.captionEditor(oneVisible).getViewIdResourceName());
    }
}
