package com.misterclothing.g2w.trial;

import android.Manifest;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.util.ArrayList;
import java.util.List;

public final class AssistedActivity extends MainActivity {
    private static final int STOCK_REQUEST = 54;
    private static final int CONTACTS_REQUEST = 55;
    private static final String DISCLOSURE_PREFERENCES = "accessibility_disclosure";
    private static final String DISCLOSURE_ACCEPTED = "accepted_v1";
    private PhotoTransfer batch;
    private List<ContactPicker.Recipient> recipients;
    private int recipientIndex, index;
    private boolean copyForManualPaste;

    @Override protected void launchPreparedShare(PhotoTransfer prepared) {
        batch = prepared;
        index = 0;
        recipientIndex = 0;
        if (!getSharedPreferences(DISCLOSURE_PREFERENCES, MODE_PRIVATE)
                .getBoolean(DISCLOSURE_ACCEPTED, false) || StockShareService.connected == null) {
            requestAccessibilityEnablement();
            return;
        }
        new AlertDialog.Builder(this).setTitle("Share " + prepared.groups.size() +
                (prepared.groups.size() == 1 ? " stock in WhatsApp" : " stocks in WhatsApp"))
            .setMessage("Choose recipients and tap Send in WhatsApp for each stock. Mister fills the caption and opens the next stock when you return.")
            .setPositiveButton("Open WhatsApp", (d,w) -> {
                recipients = null;
                copyForManualPaste = false;
                launchStock();
            })
            .setNeutralButton("Phone contacts", (d,w) -> selectPhoneContacts())
            .setNegativeButton("Cancel", (d,w) -> finishShareQueue())
            .setOnCancelListener(d -> finishShareQueue()).show();
    }

    private void requestAccessibilityEnablement() {
        boolean accepted = getSharedPreferences(DISCLOSURE_PREFERENCES, MODE_PRIVATE)
            .getBoolean(DISCLOSURE_ACCEPTED, false);
        if (accepted) {
            openAccessibilitySettings();
            return;
        }
        new AlertDialog.Builder(this).setTitle("Allow assisted WhatsApp sharing?")
            .setMessage("Mister stock sharing uses Android Accessibility only while you are sharing stock in WhatsApp. It reads the visible WhatsApp recipient and caption controls, fills the stock caption, and taps Send after you start the sharing workflow. It does not read other apps, run sharing by itself, or transmit Accessibility data to Mister. You can disable the service at any time in Android Accessibility settings.")
            .setPositiveButton("I understand", (d,w) -> {
                getSharedPreferences(DISCLOSURE_PREFERENCES, MODE_PRIVATE).edit()
                    .putBoolean(DISCLOSURE_ACCEPTED, true).apply();
                if (StockShareService.connected != null && batch != null) launchPreparedShare(batch);
                else openAccessibilitySettings();
            })
            .setNegativeButton("Cancel", (d,w) -> finishShareQueue())
            .setOnCancelListener(d -> finishShareQueue()).show();
    }

    private void openAccessibilitySettings() {
        new AlertDialog.Builder(this).setTitle("Enable stock sharing")
            .setMessage("Enable Mister stock sharing in Android Accessibility, return here, then prepare your selection again.")
            .setPositiveButton("Accessibility settings", (d,w) -> {
                finishShareQueue();
                startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
            })
            .setNegativeButton("Cancel", (d,w) -> finishShareQueue())
            .setOnCancelListener(d -> finishShareQueue()).show();
    }

    private void selectPhoneContacts() {
        if (checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) {
            openContactPicker();
        } else {
            requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, CONTACTS_REQUEST);
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != CONTACTS_REQUEST || batch == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) openContactPicker();
        else contactPickerUnavailable("Allow Contacts access in Android settings to select recipients.");
    }

    private void openContactPicker() {
        PhotoTransfer prepared = batch;
        new Thread(() -> {
            try {
                List<ContactPicker.Recipient> contacts = ContactPicker.load(this);
                runOnUiThread(() -> {
                    if (batch != prepared || isFinishing() || isDestroyed()) return;
                    if (contacts.isEmpty()) {
                        contactPickerUnavailable("No contacts with usable phone numbers were found.");
                        return;
                    }
                    ContactPicker.show(this, contacts, prepared.groups.size(), (selected, copyCaption) -> {
                        recipients = selected;
                        copyForManualPaste = copyCaption;
                        launchStock();
                    }, this::finishShareQueue);
                });
            } catch (RuntimeException error) {
                runOnUiThread(() -> {
                    if (batch == prepared && !isFinishing() && !isDestroyed()) {
                        contactPickerUnavailable("Could not read contacts. Check Contacts access and try again.");
                    }
                });
            }
        }, "mister-contact-picker").start();
    }

    private void contactPickerUnavailable(String message) {
        finishShareQueue();
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void launchStock() {
        String target = recipients == null ? null : recipients.get(recipientIndex).number();
        PhotoTransfer.ShareGroup group = batch.groups.get(index);
        ArrayList<Uri> photos = new ArrayList<>();
        for (int i = group.start; i < group.start + group.count; i++) {
            photos.add(FileProvider.getUriForFile(this, getPackageName() + ".photos", batch.files.get(i)));
        }
        Intent intent = createStockIntent(group.text, photos);
        // A best-effort recipient hint. Only a verified preview can authorize the automated tap.
        if (target != null) intent.putExtra("jid", target.substring(1) + "@s.whatsapp.net");
        StockShareService service = StockShareService.connected;
        if (service != null) service.arm(target, group.text, photos.size() > 1);
        if (copyForManualPaste) {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Stock description", group.text));
        }
        try { startActivityForResult(intent, STOCK_REQUEST); }
        catch (ActivityNotFoundException error) {
            finishShareQueue();
            Toast.makeText(this, "Install WhatsApp to share stocks.", Toast.LENGTH_LONG).show();
        }
    }

    static Intent createStockIntent(String description, ArrayList<Uri> photos) {
        Intent intent = createShareIntent(description, photos).setPackage(StockShareService.WHATSAPP);
        // WhatsApp can copy share-wide text onto every attachment. Fill its preview once instead.
        if (photos.size() > 1) intent.removeExtra(Intent.EXTRA_TEXT);
        return intent;
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != STOCK_REQUEST || batch == null) return;
        StockShareService service = StockShareService.connected;
        boolean tapped = service != null && service.sendClicked();
        if (service != null) service.clear();
        if (recipients == null) {
            if (++index >= batch.groups.size()) finishShareQueue();
            else if (tapped || result == RESULT_OK) launchStock();
            else showContinuePrompt("If you sent the previous stock in WhatsApp, continue to stock " + (index + 1) + ".");
            return;
        }
        ContactPicker.Recipient previousRecipient = recipients.get(recipientIndex);
        int previousStock = index + 1;
        if (++index >= batch.groups.size()) {
            index = 0;
            if (++recipientIndex >= recipients.size()) { finishShareQueue(); return; }
        }
        if (tapped) { launchStock(); return; }
        ContactPicker.Recipient next = recipients.get(recipientIndex);
        showContinuePrompt("Continue if you sent stock " + previousStock + " to " + previousRecipient
            + ". Next is stock " + (index + 1) + " for " + next + ".");
    }

    private void showContinuePrompt(String message) {
        new AlertDialog.Builder(this).setTitle("Continue sharing?")
            .setMessage(message)
            .setPositiveButton("Next stock", (d,w) -> launchStock())
            .setNegativeButton("Stop", (d,w) -> finishShareQueue())
            .setOnCancelListener(d -> finishShareQueue()).show();
    }

    @Override protected void finishShareQueue() {
        if (StockShareService.connected != null) StockShareService.connected.clear();
        batch = null;
        recipients = null;
        super.finishShareQueue();
    }

    @Override protected void onDestroy() {
        if (StockShareService.connected != null) StockShareService.connected.clear();
        super.onDestroy();
    }
}
