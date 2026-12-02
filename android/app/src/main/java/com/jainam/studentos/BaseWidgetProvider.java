package com.jainam.studentos;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.widget.RemoteViews;

/**
 * Base for the three home-screen widgets. Handles inflation, theming and the
 * "data synced before midnight" staleness flag; subclasses only fill in the
 * text and the tap targets.
 */
public abstract class BaseWidgetProvider extends AppWidgetProvider {

    protected abstract void bind(Context context, RemoteViews views, SharedPreferences data, boolean stale);

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        SharedPreferences data = WidgetSupport.prefs(context);
        boolean stale = WidgetSupport.syncedOnEarlierDay(data.getLong("syncedAtMillis", 0L));
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_card);
            WidgetSupport.applyTheme(views, data.getString("theme", "dark"));
            bind(context, views, data, stale);
            manager.updateAppWidget(appWidgetId, views);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, manager, appWidgetId, newOptions);
        onUpdate(context, manager, new int[] { appWidgetId });
    }
}
