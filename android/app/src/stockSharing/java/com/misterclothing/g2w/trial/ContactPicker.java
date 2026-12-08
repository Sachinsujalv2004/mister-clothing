package com.misterclothing.g2w.trial;

import android.app.Activity;
import android.app.AlertDialog;
import android.database.Cursor;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.telephony.PhoneNumberUtils;
import android.telephony.TelephonyManager;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;

final class ContactPicker {
    record Recipient(String name, String number) {
        @Override public String toString() { return name + "  ·  " + number; }
    }

    interface OnStart {
        void start(List<Recipient> recipients, boolean copyCaption);
    }

    static List<Recipient> load(Activity activity) {
        TelephonyManager telephony = activity.getSystemService(TelephonyManager.class);
        String country = telephony == null ? "" : telephony.getSimCountryIso();
        if (country == null || country.isEmpty()) country = Locale.getDefault().getCountry();
        country = country.toUpperCase(Locale.ROOT);
        String[] columns = { Phone.DISPLAY_NAME_PRIMARY, Phone.NUMBER, Phone.NORMALIZED_NUMBER };
        List<Recipient> contacts = new ArrayList<>();
        try (Cursor cursor = activity.getContentResolver().query(Phone.CONTENT_URI, columns,
                null, null, Phone.SORT_KEY_PRIMARY + " ASC")) {
            if (cursor == null) return contacts;
            while (cursor.moveToNext()) {
                String number = internationalNumber(cursor.getString(2), cursor.getString(1), country);
                if (number.isEmpty()) continue;
                String name = cursor.getString(0);
                contacts.add(new Recipient(name == null || name.trim().isEmpty() ? "Unnamed contact" : name, number));
            }
        }
        return contacts;
    }

    static String internationalNumber(String normalized, String raw, String country) {
        if (raw == null || !raw.matches("[+0-9 ().\\-\\u00a0\\u202f]+")) return "";
        String number = StockShareService.phone(normalized);
        if (number.isEmpty()) number = StockShareService.phone(raw);
        if (number.isEmpty() && !country.isEmpty()) {
            number = StockShareService.phone(PhoneNumberUtils.formatNumberToE164(raw, country));
        }
        return number;
    }

    static void show(Activity activity, List<Recipient> contacts, int stockCount, OnStart start, Runnable cancel) {
        LinkedHashMap<String, Recipient> selected = new LinkedHashMap<>();
        ArrayList<Recipient> visible = new ArrayList<>(contacts);
        EditText search = new EditText(activity);
        search.setSingleLine(true);
        search.setHint("Search name or phone number");
        ListView list = new ListView(activity);
        list.setChoiceMode(ListView.CHOICE_MODE_MULTIPLE);
        ArrayAdapter<Recipient> adapter = new ArrayAdapter<>(activity, android.R.layout.simple_list_item_multiple_choice, visible);
        list.setAdapter(adapter);
        CheckBox copy = new CheckBox(activity);
        copy.setText("Copy each description as a backup");
        LinearLayout content = new LinearLayout(activity);
        content.setOrientation(LinearLayout.VERTICAL);
        content.addView(search);
        int listHeight = Math.round(300 * activity.getResources().getDisplayMetrics().density);
        content.addView(list, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, listHeight));
        content.addView(copy);

        AlertDialog dialog = new AlertDialog.Builder(activity)
            .setTitle("Choose WhatsApp recipients")
            .setView(content)
            .setPositiveButton("Review", (d, w) -> review(activity,
                new ArrayList<>(selected.values()), stockCount, copy.isChecked(), start, cancel))
            .setNegativeButton("Cancel", (d, w) -> cancel.run())
            .setOnCancelListener(d -> cancel.run()).create();
        dialog.show();
        dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
        Runnable updateChecks = () -> {
            list.clearChoices();
            for (int i = 0; i < visible.size(); i++) {
                if (selected.containsKey(visible.get(i).number())) list.setItemChecked(i, true);
            }
            int count = selected.size();
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(count > 0);
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setText("Review (" + count + ")");
        };
        list.setOnItemClickListener((parent, row, position, id) -> {
            Recipient recipient = visible.get(position);
            if (list.isItemChecked(position)) selected.put(recipient.number(), recipient);
            else selected.remove(recipient.number());
            updateChecks.run();
            adapter.notifyDataSetChanged();
        });
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                String query = s.toString().trim().toLowerCase(Locale.ROOT);
                visible.clear();
                for (Recipient contact : contacts) {
                    if (contact.toString().toLowerCase(Locale.ROOT).contains(query)) visible.add(contact);
                }
                updateChecks.run();
                adapter.notifyDataSetChanged();
            }
            @Override public void afterTextChanged(Editable s) {}
        });
    }

    private static void review(Activity activity, List<Recipient> recipients, int stockCount,
            boolean copyCaption, OnStart start, Runnable cancel) {
        StringBuilder message = new StringBuilder("Each recipient will get ")
            .append(stockCount).append(stockCount == 1 ? " stock.\n\n" : " stocks.\n\n");
        for (Recipient recipient : recipients) message.append(recipient).append('\n');
        new AlertDialog.Builder(activity).setTitle("Review " + recipients.size() + " recipients")
            .setMessage(message.toString().trim())
            .setPositiveButton("Start sharing", (d, w) -> start.start(recipients, copyCaption))
            .setNegativeButton("Cancel", (d, w) -> cancel.run())
            .setOnCancelListener(d -> cancel.run()).show();
    }
}
