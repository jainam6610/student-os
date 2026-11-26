package com.jainam.studentos;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class AccessibilityStatusResolverTest {

    @Test
    public void globalOffWinsOverStaleSecureComponent() {
        assertEquals(
                AccessibilityStatusResolver.State.DISABLED,
                AccessibilityStatusResolver.resolve(
                        false,
                        false,
                        false,
                        true
                )
        );
    }

    @Test
    public void globalOnAndExactManagerComponentIsEnabled() {
        assertEquals(
                AccessibilityStatusResolver.State.ENABLED,
                AccessibilityStatusResolver.resolve(
                        true,
                        true,
                        true,
                        true
                )
        );
    }

    @Test
    public void managerComponentCanConfirmEnabledWhenGlobalReadFails() {
        assertEquals(
                AccessibilityStatusResolver.State.ENABLED,
                AccessibilityStatusResolver.resolve(
                        null,
                        true,
                        null,
                        null
                )
        );
    }

    @Test
    public void secureFallbackRequiresGlobalOnAndExactComponent() {
        assertEquals(
                AccessibilityStatusResolver.State.ENABLED,
                AccessibilityStatusResolver.resolve(
                        null,
                        null,
                        true,
                        true
                )
        );
        assertEquals(
                AccessibilityStatusResolver.State.DISABLED,
                AccessibilityStatusResolver.resolve(
                        null,
                        null,
                        true,
                        false
                )
        );
    }

    @Test
    public void incompleteReadsRemainUnavailable() {
        assertEquals(
                AccessibilityStatusResolver.State.UNAVAILABLE,
                AccessibilityStatusResolver.resolve(
                        null,
                        null,
                        null,
                        null
                )
        );
        assertEquals(
                AccessibilityStatusResolver.State.UNAVAILABLE,
                AccessibilityStatusResolver.resolve(
                        true,
                        null,
                        null,
                        null
                )
        );
    }
}
