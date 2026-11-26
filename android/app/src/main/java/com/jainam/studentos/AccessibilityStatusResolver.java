package com.jainam.studentos;

/**
 * Resolves Android accessibility state without treating a stale component list
 * as proof that the global Accessibility switch is on.
 *
 * <p>Android can retain a service component in
 * {@code Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES} while the global
 * Accessibility switch is off. A nullable input means that source could not be
 * read; {@code false} means it was read successfully and did not contain the
 * exact service.</p>
 */
final class AccessibilityStatusResolver {

    enum State {
        ENABLED,
        DISABLED,
        UNAVAILABLE
    }

    private AccessibilityStatusResolver() {}

    static State resolve(
            Boolean managerGlobalEnabled,
            Boolean managerComponentEnabled,
            Boolean secureGlobalEnabled,
            Boolean secureComponentEnabled
    ) {
        // The manager's global switch is authoritative. A component may remain
        // listed in secure settings after the user turns Accessibility off.
        if (Boolean.FALSE.equals(managerGlobalEnabled)) {
            return State.DISABLED;
        }

        // The manager's exact component list is the strongest positive signal.
        if (Boolean.TRUE.equals(managerComponentEnabled)) {
            return State.ENABLED;
        }

        if (Boolean.TRUE.equals(managerGlobalEnabled)) {
            // OEM builds can briefly omit the component from the manager list.
            // The secure component list is a safe fallback only while the global
            // switch is known to be on.
            if (Boolean.TRUE.equals(secureComponentEnabled)) {
                return State.ENABLED;
            }
            if (Boolean.FALSE.equals(managerComponentEnabled)
                    || Boolean.FALSE.equals(secureComponentEnabled)) {
                return State.DISABLED;
            }
            return State.UNAVAILABLE;
        }

        // The manager global state was unavailable. Fall back to secure settings
        // only when both its global switch and exact component are known.
        if (Boolean.TRUE.equals(secureGlobalEnabled)
                && Boolean.TRUE.equals(secureComponentEnabled)) {
            return State.ENABLED;
        }
        if (Boolean.FALSE.equals(secureGlobalEnabled)
                || Boolean.FALSE.equals(managerComponentEnabled)
                || Boolean.FALSE.equals(secureComponentEnabled)) {
            return State.DISABLED;
        }
        return State.UNAVAILABLE;
    }
}
