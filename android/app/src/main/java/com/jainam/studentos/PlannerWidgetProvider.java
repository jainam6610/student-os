package com.jainam.studentos;

import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/** Home-screen widget: today's workload plus the next planner event. */
public class PlannerWidgetProvider extends BaseWidgetProvider {

    @Override
    protected void bind(Context context, RemoteViews views, SharedPreferences data, boolean stale) {
        boolean configured = data.getBoolean("configured", false);
        int due = Math.max(0, data.getInt("tasksDueToday", 0));
        int done = Math.max(0, data.getInt("tasksDoneToday", 0));
        String eventTitle = safe(data.getString("nextEventTitle", ""));
        String eventTime = safe(data.getString("nextEventTime", ""));

        views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_planner_title));
        views.setViewVisibility(R.id.widget_action_2, android.view.View.VISIBLE);
        views.setTextViewText(R.id.widget_action_1, context.getString(R.string.widget_action_quick_task));
        views.setTextViewText(R.id.widget_action_2, context.getString(R.string.widget_action_planner));
        WidgetSupport.openView(context, views, R.id.widget_action_1, "quick-task");
        WidgetSupport.openView(context, views, R.id.widget_action_2, "planner");
        WidgetSupport.openView(context, views, R.id.widget_root, "planner");

        if (!configured) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_empty_value));
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_setup_hint));
            return;
        }

        views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_tasks_due, due, done));

        if (!eventTitle.isEmpty()) {
            views.setTextViewText(R.id.widget_secondary,
                eventTime.isEmpty() ? eventTitle : eventTime + " · " + eventTitle);
        } else {
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_nothing_scheduled));
        }
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }
}
