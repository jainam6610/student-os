package com.jainam.studentos;

import java.util.Collection;

/**
 * Matches Android's flattened accessibility-service component names exactly.
 *
 * <p>Android may expose a component as either {@code package/full.ClassName} or
 * {@code package/.ClassName}. Package-only matching is not sufficient because a
 * future second service in the same package would make an unrelated service look
 * enabled.</p>
 */
final class AccessibilityComponentMatcher {

    private AccessibilityComponentMatcher() {}

    static boolean matches(String value, String expectedPackage, String expectedClass) {
        if (value == null || expectedPackage == null || expectedClass == null) {
            return false;
        }

        String trimmed = value.trim();
        int separator = trimmed.indexOf('/');
        if (separator <= 0 || separator == trimmed.length() - 1) {
            return false;
        }

        String servicePackage = trimmed.substring(0, separator);
        String serviceClass = trimmed.substring(separator + 1);
        if (serviceClass.startsWith(".")) {
            serviceClass = servicePackage + serviceClass;
        }

        return expectedPackage.equals(servicePackage) && expectedClass.equals(serviceClass);
    }

    static boolean matchesAny(
            String colonSeparatedComponents,
            String expectedPackage,
            String expectedClass
    ) {
        if (colonSeparatedComponents == null || colonSeparatedComponents.trim().isEmpty()) {
            return false;
        }
        for (String component : colonSeparatedComponents.split(":")) {
            if (matches(component, expectedPackage, expectedClass)) {
                return true;
            }
        }
        return false;
    }

    static boolean matchesAny(
            Collection<String> components,
            String expectedPackage,
            String expectedClass
    ) {
        if (components == null) {
            return false;
        }
        for (String component : components) {
            if (matches(component, expectedPackage, expectedClass)) {
                return true;
            }
        }
        return false;
    }
}
