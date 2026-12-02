package com.jainam.studentos;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/** Home-screen widget: today's focus minutes against the daily goal. */
public class FocusWidgetProvider extends BaseWidgetProvider {

    @Override
    protected void bind(Context context, RemoteViews views, SharedPreferences data, boolean stale) {
        boolean configured = data.getBoolean("configured", false);
        // Minutes synced before midnight belong to yesterday.
        int focus = stale ? 0 : data.getInt("focusMinutesToday", 0);
        int goal = Math.max(1, data.getInt("dailyGoalMinutes", 120));
        int streak = data.getInt("streak", 0);

        views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_focus_title));
        views.setViewVisibility(R.id.widget_action_2, View.GONE);
        views.setTextViewText(R.id.widget_action_1, context.getString(R.string.widget_action_focus));
        WidgetSupport.openView(context, views, R.id.widget_action_1, "focus");
        WidgetSupport.openView(context, views, R.id.widget_root, "focus");

        if (!configured) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_empty_value));
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_setup_hint));
            return;
        }

        views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_focus_progress, focus, goal));
        if (focus <= 0) {
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_focus_hint));
        } else if (streak > 0) {
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_streak_days, streak));
        } else {
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_focus_hint));
        }
    }
}
