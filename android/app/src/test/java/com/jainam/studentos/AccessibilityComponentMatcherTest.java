package com.jainam.studentos;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.Arrays;

public class AccessibilityComponentMatcherTest {

    private static final String PACKAGE = "com.jainam.studentos";
    private static final String CLASS = "com.jainam.studentos.DeepLockService";

    @Test
    public void matchesFullyQualifiedComponent() {
        assertTrue(AccessibilityComponentMatcher.matches(
                PACKAGE + "/" + CLASS,
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void matchesRelativeComponent() {
        assertTrue(AccessibilityComponentMatcher.matches(
                PACKAGE + "/.DeepLockService",
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void doesNotMatchAnotherServiceInSamePackage() {
        assertFalse(AccessibilityComponentMatcher.matches(
                PACKAGE + "/.SomeOtherAccessibilityService",
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void doesNotMatchSameClassNameInAnotherPackage() {
        assertFalse(AccessibilityComponentMatcher.matches(
                "com.example.app/com.jainam.studentos.DeepLockService",
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void matchesOneComponentInSecureSettingList() {
        assertTrue(AccessibilityComponentMatcher.matchesAny(
                "com.other/.Service:" + PACKAGE + "/.DeepLockService",
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void matchesOneComponentInManagerList() {
        assertTrue(AccessibilityComponentMatcher.matchesAny(
                Arrays.asList(
                        "com.other/.Service",
                        PACKAGE + "/com.jainam.studentos.DeepLockService"
                ),
                PACKAGE,
                CLASS
        ));
    }

    @Test
    public void rejectsMalformedOrEmptyValues() {
        assertFalse(AccessibilityComponentMatcher.matches(null, PACKAGE, CLASS));
        assertFalse(AccessibilityComponentMatcher.matches("", PACKAGE, CLASS));
        assertFalse(AccessibilityComponentMatcher.matches(PACKAGE, PACKAGE, CLASS));
        assertFalse(AccessibilityComponentMatcher.matchesAny(
                (String) null,
                PACKAGE,
                CLASS
        ));
    }
}
