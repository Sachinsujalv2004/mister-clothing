package com.misterclothing.g2w.trial;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Locale;

/** Only active for one preview explicitly armed by the local activity. */
public final class StockShareService extends AccessibilityService {
    static final String WHATSAPP = "com.whatsapp";
    static StockShareService connected;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String number, caption;
    private boolean needsCaptionEdit, captionWritten, captionFocusRequested, clicked, backed;
    private int captionWindow = -1;

    static String phone(CharSequence label) {
        if (label == null) return "";
        String compact = label.toString().trim().replaceAll("[ ()\\-\\u00a0\\u202f]", "");
        return compact.matches("\\+[1-9][0-9]{6,14}") ? compact : "";
    }

    void arm(String target, String description, boolean needsCaptionEdit) {
        clear();
        number = target;
        caption = description;
        this.needsCaptionEdit = needsCaptionEdit;
        handler.postDelayed(this::clear, 90_000);
    }

    boolean sendClicked() { return clicked; }

    void clear() {
        handler.removeCallbacksAndMessages(null);
        number = null;
        caption = null;
        captionWritten = false;
        captionFocusRequested = false;
        clicked = false;
        backed = false;
        captionWindow = -1;
    }

    @Override protected void onServiceConnected() { connected = this; }
    @Override public void onInterrupt() { clear(); }
    @Override public boolean onUnbind(Intent intent) {
        clear();
        connected = null;
        return super.onUnbind(intent);
    }

    private AccessibilityNodeInfo unique(AccessibilityNodeInfo root, String id) {
        List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByViewId(WHATSAPP + ":id/" + id);
        AccessibilityNodeInfo match = null;
        for (AccessibilityNodeInfo node : nodes) {
            if (!node.isVisibleToUser()) continue;
            if (match != null) return null;
            match = node;
        }
        return match;
    }

    static AccessibilityNodeInfo captionEditor(AccessibilityNodeInfo root) {
        // Different WhatsApp previews can expose the editor under different view IDs.
        ArrayDeque<AccessibilityNodeInfo> pending = new ArrayDeque<>();
        pending.add(root);
        AccessibilityNodeInfo match = null;
        while (!pending.isEmpty()) {
            AccessibilityNodeInfo node = pending.removeFirst();
            if (isCaptionEditor(node)) {
                if (match != null) return null;
                match = node;
            }
            for (int i = 0; i < node.getChildCount(); i++) {
                AccessibilityNodeInfo child = node.getChild(i);
                if (child != null) pending.addLast(child);
            }
        }
        return match;
    }

    private static boolean isCaptionEditor(AccessibilityNodeInfo node) {
        if (!node.isVisibleToUser() || !node.isEditable() || !node.isEnabled()) return false;
        String id = String.valueOf(node.getViewIdResourceName());
        if (id.startsWith(WHATSAPP + ":id/") &&
                id.substring((WHATSAPP + ":id/").length()).contains("caption")) return true;
        String hint = String.valueOf(node.getHintText()).trim().toLowerCase(Locale.ROOT);
        return hint.equals("add a caption") || hint.equals("add a caption…") ||
                hint.equals("add a caption...") || hint.equals("caption");
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if (caption == null || !WHATSAPP.contentEquals(String.valueOf(event.getPackageName()))) return;
        if (number == null && event.getEventType() == AccessibilityEvent.TYPE_VIEW_CLICKED &&
                captionWindow >= 0 && event.getWindowId() == captionWindow) {
            AccessibilityNodeInfo source = event.getSource();
            if (source != null && (WHATSAPP + ":id/send").equals(source.getViewIdResourceName())) {
                clicked = true;
                return;
            }
        }
        inspectPreview();
    }

    private void inspectPreview() {
        if (caption == null) return;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null || !WHATSAPP.contentEquals(String.valueOf(root.getPackageName()))) return;
        if (clicked) {
            if (number == null) return;
            AccessibilityNodeInfo header = unique(root, "conversation_contact_name");
            if (!backed && header != null && number.equals(phone(header.getText())) && unique(root, "entry") != null) {
                backed = true;
                performGlobalAction(GLOBAL_ACTION_BACK);
            }
            return;
        }
        AccessibilityNodeInfo input = captionEditor(root);
        if (input == null) return;
        if (number == null) {
            processCaption(input, null);
            if (caption.contentEquals(String.valueOf(input.getText()))) captionWindow = root.getWindowId();
            return;
        }
        // Filling the preview is reversible. A matching phone number is required to send.
        AccessibilityNodeInfo recipient = unique(root, "recipient_text");
        String visibleNumber = recipient == null ? "" : phone(recipient.getText());
        if (!visibleNumber.isEmpty() && !number.equals(visibleNumber)) return;
        AccessibilityNodeInfo send = number.equals(visibleNumber) ? unique(root, "send") : null;
        processCaption(input, send);
    }

    void processCaption(AccessibilityNodeInfo input, AccessibilityNodeInfo send) {
        if (clicked || caption == null) return;
        CharSequence text = input.getText();
        if (input.isShowingHintText() || (text != null && text.toString().contentEquals(
                String.valueOf(input.getHintText())))) text = null;
        if (text == null || text.length() == 0) {
            if (!needsCaptionEdit || captionWritten || !input.isEditable() || !input.isEnabled()) return;
            Bundle arguments = new Bundle();
            arguments.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, caption);
            captionWritten = input.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, arguments);
            if (captionWritten) {
                // Some keyboards do not emit a text change event for an accessibility edit.
                handler.postDelayed(this::inspectPreview, 250);
            } else if (!captionFocusRequested) {
                captionFocusRequested = true;
                if (input.performAction(AccessibilityNodeInfo.ACTION_FOCUS)) {
                    handler.postDelayed(this::inspectPreview, 250);
                }
            }
            return;
        }
        if ((needsCaptionEdit && !captionWritten) || !caption.contentEquals(text) ||
                send == null || !send.isClickable() || !send.isEnabled()) return;
        clicked = true;
        if (!send.performAction(AccessibilityNodeInfo.ACTION_CLICK)) clear();
    }
}
