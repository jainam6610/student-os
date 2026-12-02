package com.jainam.studentos;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.jainam.studentos.alarm.AlarmPlugin;

public class MainActivity extends BridgeActivity {

    /**
     * Navigation requested by a home-screen widget. Kept until the web app is
     * actually able to handle it — on a cold start the JS bridge does not exist
     * yet, and the old code silently dropped the tap because of that.
     */
    private static volatile String pendingNavigate;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        initialPlugins.add(DeepLockPlugin.class);
        initialPlugins.add(AlarmPlugin.class);
        initialPlugins.add(StudentWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        captureNavigate(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureNavigate(intent);
    }

    /** Called from JS through {@link StudentWidgetPlugin#getPendingNavigation}. */
    static String consumePendingNavigation() {
        String value = pendingNavigate;
        pendingNavigate = null;
        return value;
    }

    private void captureNavigate(Intent intent) {
        if (intent == null) return;
        final String target = intent.getStringExtra("navigate_to");
        if (target == null || target.isEmpty()) return;
        pendingNavigate = target;
        dispatchIfReady(target);
    }

    /**
     * Warm start: the webview is alive, so navigate immediately. Clears the
     * buffer only when the JS handler was actually present, otherwise the app
     * keeps it for the post-mount consume.
     */
    private void dispatchIfReady(final String target) {
        WebView webView = getBridge() == null ? null : getBridge().getWebView();
        if (webView == null) return;

        webView.evaluateJavascript("(typeof window.__navigateTo === 'function')", ready -> {
            if (!"true".equals(ready)) return;
            String script = "quick-task".equals(target)
                ? "(function(){try{localStorage.setItem('student-os-open-quick-task','1');}catch(e){}"
                    + "if(window.__navigateTo){window.__navigateTo('tasks');}"
                    + "window.dispatchEvent(new Event('student-os:quick-task'));})()"
                : "window.__navigateTo && window.__navigateTo('" + target + "')";
            webView.evaluateJavascript(script, result -> pendingNavigate = null);
        });
    }
}
