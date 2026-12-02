package com.jainam.studentos;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;

import java.util.Calendar;

/**
 * Shared plumbing for the home-screen widgets: preference keys, theme colours,
 * calendar-day maths and deep-link {@link PendingIntent}s.
 *
 * The JS side ({@code lib/widget-sync.ts}) is the single writer of these
 * preferences; the widgets only read them.
 */
final class WidgetSupport {
    static final String PREFS = "student_os_home_widget";
    private static final long DAY_MS = 86_400_000L;

    private WidgetSupport() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Applies the app's current theme (light / dark / amoled) to a widget. */
    static void applyTheme(RemoteViews views, String theme) {
        String value = theme == null ? "dark" : theme;
        int root;
        int primary;
        int secondary;
        int accent;
        if ("light".equals(value)) {
            root = Color.parseColor("#F4F1F8");
            primary = Color.parseColor("#241F2A");
            secondary = Color.parseColor("#4B4653");
            accent = Color.parseColor("#5B3FB8");
        } else if ("amoled".equals(value)) {
            root = Color.parseColor("#000000");
            primary = Color.parseColor("#FFFFFF");
            secondary = Color.parseColor("#B9B9C6");
            accent = Color.parseColor("#D6C8FF");
        } else {
            root = Color.parseColor("#171923");
            primary = Color.parseColor("#FFFFFF");
            secondary = Color.parseColor("#E6E7EB");
            accent = Color.parseColor("#D6C8FF");
        }
        views.setInt(R.id.widget_root, "setBackgroundColor", root);
        views.setTextColor(R.id.widget_title, accent);
        views.setTextColor(R.id.widget_primary, primary);
        views.setTextColor(R.id.widget_secondary, secondary);
    }

    /**
     * Whole calendar days until {@code dateMillis} (0 = today, 1 = tomorrow).
     * Returns -1 when the date is missing or already past. Uses midnight
     * boundaries so a countdown never truncates a partial day away.
     */
    static long daysUntil(long dateMillis) {
        if (dateMillis <= 0L) return -1L;
        Calendar today = Calendar.getInstance();
        Calendar target = Calendar.getInstance();
        target.setTimeInMillis(dateMillis);
        zeroTime(today);
        zeroTime(target);
        long diff = target.getTimeInMillis() - today.getTimeInMillis();
        long days = Math.round(diff / (double) DAY_MS);
        return days < 0 ? -1L : days;
    }

    /** True when the last JS sync happened before midnight today. */
    static boolean syncedOnEarlierDay(long syncedAtMillis) {
        if (syncedAtMillis <= 0L) return true;
        Calendar synced = Calendar.getInstance();
        synced.setTimeInMillis(syncedAtMillis);
        Calendar now = Calendar.getInstance();
        return synced.get(Calendar.YEAR) != now.get(Calendar.YEAR)
            || synced.get(Calendar.DAY_OF_YEAR) != now.get(Calendar.DAY_OF_YEAR);
    }

    private static void zeroTime(Calendar calendar) {
        calendar.set(Calendar.HOUR_OF_DAY, 0);
        calendar.set(Calendar.MINUTE, 0);
        calendar.set(Calendar.SECOND, 0);
        calendar.set(Calendar.MILLISECOND, 0);
    }

    static void refresh(Context context, Class<? extends AppWidgetProvider> providerClass) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, providerClass);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids == null || ids.length == 0) return;
        try {
            AppWidgetProvider provider = providerClass.getDeclaredConstructor().newInstance();
            provider.onUpdate(context, manager, ids);
        } catch (ReflectiveOperationException ignored) {
            // A widget that cannot be re-inflated simply keeps its last frame.
        }
    }

    static void refreshAll(Context context) {
        refresh(context, ExamWidgetProvider.class);
        refresh(context, FocusWidgetProvider.class);
        refresh(context, PlannerWidgetProvider.class);
    }

    /** Opens the app without navigating anywhere. */
    static void openApp(Context context, RemoteViews views, int viewId) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        views.setOnClickPendingIntent(viewId, PendingIntent.getActivity(context, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    /** Opens the app on a specific view. */
    static void openView(Context context, RemoteViews views, int viewId, String target) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("navigate_to", target);
        intent.setAction("com.jainam.studentos.WIDGET." + target);
        views.setOnClickPendingIntent(viewId, PendingIntent.getActivity(context, target.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }
}
