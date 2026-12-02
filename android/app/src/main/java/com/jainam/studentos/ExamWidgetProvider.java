package com.jainam.studentos;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/** Home-screen widget: days remaining until the next exam. */
public class ExamWidgetProvider extends BaseWidgetProvider {

    @Override
    protected void bind(Context context, RemoteViews views, SharedPreferences data, boolean stale) {
        boolean configured = data.getBoolean("configured", false);
        String examName = safe(data.getString("examName", ""));
        long days = WidgetSupport.daysUntil(data.getLong("examDateMillis", 0L));

        views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_exam_title));
        views.setViewVisibility(R.id.widget_action_2, View.GONE);
        views.setTextViewText(R.id.widget_action_1, context.getString(R.string.widget_action_planner));
        WidgetSupport.openView(context, views, R.id.widget_action_1, "planner");
        WidgetSupport.openView(context, views, R.id.widget_root, "exams");

        if (!configured) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_empty_value));
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_setup_hint));
        } else if (days < 0 || examName.isEmpty()) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_empty_value));
            views.setTextViewText(R.id.widget_secondary, context.getString(R.string.widget_no_exam));
        } else if (days == 0) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_today));
            views.setTextViewText(R.id.widget_secondary, examName);
        } else if (days == 1) {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_tomorrow));
            views.setTextViewText(R.id.widget_secondary, examName);
        } else {
            views.setTextViewText(R.id.widget_primary, context.getString(R.string.widget_days_left, (int) days));
            views.setTextViewText(R.id.widget_secondary, examName);
        }
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }
}
