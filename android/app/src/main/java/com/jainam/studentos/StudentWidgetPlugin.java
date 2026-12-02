package com.jainam.studentos;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web app and the home-screen widgets.
 *
 * The web layer pushes a small summary ({@code updateWidgetData}) which lands in
 * SharedPreferences; the widgets render from that. The same preferences back
 * the deep links, so a widget tap opens the right view.
 */
@CapacitorPlugin(name = "StudentWidget")
public class StudentWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        Context context = getContext();
        SharedPreferences.Editor editor = WidgetSupport.prefs(context).edit();

        editor.putBoolean("configured", Boolean.TRUE.equals(call.getBoolean("configured", false)));
        editor.putString("theme", safe(call.getString("theme", "dark")));
        editor.putString("examName", safe(call.getString("examName", "")));
        editor.putLong("examDateMillis", longOr(call.getLong("examDateMillis", 0L), 0L));
        editor.putInt("focusMinutesToday", intOr(call.getInt("focusMinutesToday", 0), 0));
        editor.putInt("dailyGoalMinutes", Math.max(1, intOr(call.getInt("dailyGoalMinutes", 120), 120)));
        editor.putInt("streak", Math.max(0, intOr(call.getInt("streak", 0), 0)));
        editor.putInt("tasksDueToday", Math.max(0, intOr(call.getInt("tasksDueToday", 0), 0)));
        editor.putInt("tasksDoneToday", Math.max(0, intOr(call.getInt("tasksDoneToday", 0), 0)));
        editor.putString("nextEventTitle", safe(call.getString("nextEventTitle", "")));
        editor.putString("nextEventTime", safe(call.getString("nextEventTime", "")));
        editor.putLong("syncedAtMillis", System.currentTimeMillis());
        editor.apply();

        WidgetSupport.refreshAll(context);
        call.resolve();
    }

    @PluginMethod
    public void clearWidgetData(PluginCall call) {
        Context context = getContext();
        WidgetSupport.prefs(context).edit().clear().apply();
        WidgetSupport.refreshAll(context);
        call.resolve(new JSObject());
    }

    /**
     * Returns (and clears) a navigation target captured from a widget tap.
     * Buffering here is what makes a cold start work: the webview is not ready
     * when the intent arrives, so the app pulls the target once React mounts.
     */
    @PluginMethod
    public void getPendingNavigation(PluginCall call) {
        JSObject result = new JSObject();
        result.put("target", MainActivity.consumePendingNavigation());
        call.resolve(result);
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }

    private static long longOr(Long value, long fallback) {
        return value == null ? fallback : value;
    }

    private static int intOr(Integer value, int fallback) {
        return value == null ? fallback : value;
    }
}
