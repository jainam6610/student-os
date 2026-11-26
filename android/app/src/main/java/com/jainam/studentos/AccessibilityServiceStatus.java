package com.jainam.studentos;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.provider.Settings;
import android.view.accessibility.AccessibilityManager;

import java.util.ArrayList;
import java.util.List;

/**
 * Reads the current Android accessibility state from both authoritative sources.
 *
 * <p>{@link AccessibilityManager} is the normal source, while
 * {@link Settings.Secure#ENABLED_ACCESSIBILITY_SERVICES} is a fallback on OEM
 * builds where the manager's service list is temporarily incomplete. Secure
 * settings alone are not sufficient: Android can retain a service component in
 * that list after the global Accessibility switch has been turned off. A read
 * failure is reported as {@code unavailable}; it must never be presented to the
 * user as proof that the service is disabled.</p>
 */
final class AccessibilityServiceStatus {

    static final String STATUS_ENABLED = "enabled";
    static final String STATUS_DISABLED = "disabled";
    static final String STATUS_UNAVAILABLE = "unavailable";

    static final class Status {
        private final boolean enabled;
        private final boolean serviceRunning;
        private final String status;
        private final long checkedAt;
        private final String error;

        Status(
                boolean enabled,
                boolean serviceRunning,
                String status,
                long checkedAt,
                String error
        ) {
            this.enabled = enabled;
            this.serviceRunning = serviceRunning;
            this.status = status;
            this.checkedAt = checkedAt;
            this.error = error;
        }

        boolean isEnabled() {
            return enabled;
        }

        boolean isServiceRunning() {
            return serviceRunning;
        }

        String getStatus() {
            return status;
        }

        long getCheckedAt() {
            return checkedAt;
        }

        String getError() {
            return error;
        }
    }

    private AccessibilityServiceStatus() {}

    static Status read(Context context) {
        if (context == null) {
            return new Status(
                    false,
                    false,
                    STATUS_UNAVAILABLE,
                    System.currentTimeMillis(),
                    "Context unavailable"
            );
        }

        String expectedPackage = context.getPackageName();
        String expectedClass = DeepLockService.class.getName();
        Boolean managerGlobalEnabled = null;
        Boolean managerComponentEnabled = null;
        Boolean secureGlobalEnabled = null;
        Boolean secureComponentEnabled = null;
        String firstError = null;

        try {
            AccessibilityManager manager =
                    (AccessibilityManager) context.getSystemService(Context.ACCESSIBILITY_SERVICE);
            if (manager != null) {
                managerGlobalEnabled = manager.isEnabled();
            } else {
                firstError = "AccessibilityManager unavailable";
            }
        } catch (Exception error) {
            firstError = describeError(error);
        }

        try {
            AccessibilityManager manager =
                    (AccessibilityManager) context.getSystemService(Context.ACCESSIBILITY_SERVICE);
            if (manager != null) {
                List<AccessibilityServiceInfo> services = manager.getEnabledAccessibilityServiceList(
                        AccessibilityServiceInfo.FEEDBACK_ALL_MASK
                );
                List<String> ids = new ArrayList<>();
                if (services != null) {
                    for (AccessibilityServiceInfo service : services) {
                        if (service != null && service.getId() != null) {
                            ids.add(service.getId());
                        }
                    }
                }
                managerComponentEnabled = AccessibilityComponentMatcher.matchesAny(
                        ids,
                        expectedPackage,
                        expectedClass
                );
            }
        } catch (Exception error) {
            if (firstError == null) {
                firstError = describeError(error);
            }
        }

        try {
            String globalValue = Settings.Secure.getString(
                    context.getContentResolver(),
                    Settings.Secure.ACCESSIBILITY_ENABLED
            );
            secureGlobalEnabled = globalValue == null ? null : "1".equals(globalValue);
        } catch (Exception error) {
            if (firstError == null) {
                firstError = describeError(error);
            }
        }

        try {
            String enabledServices = Settings.Secure.getString(
                    context.getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            );
            secureComponentEnabled = AccessibilityComponentMatcher.matchesAny(
                    enabledServices,
                    expectedPackage,
                    expectedClass
            );
        } catch (Exception error) {
            if (firstError == null) {
                firstError = describeError(error);
            }
        }

        AccessibilityStatusResolver.State state = AccessibilityStatusResolver.resolve(
                managerGlobalEnabled,
                managerComponentEnabled,
                secureGlobalEnabled,
                secureComponentEnabled
        );
        String status;
        switch (state) {
            case ENABLED:
                status = STATUS_ENABLED;
                break;
            case DISABLED:
                status = STATUS_DISABLED;
                break;
            default:
                status = STATUS_UNAVAILABLE;
                break;
        }

        return new Status(
                state == AccessibilityStatusResolver.State.ENABLED,
                DeepLockService.isServiceRunning(),
                status,
                System.currentTimeMillis(),
                firstError
        );
    }

    private static String describeError(Exception error) {
        return error.getClass().getSimpleName()
                + (error.getMessage() == null ? "" : ": " + error.getMessage());
    }
}
