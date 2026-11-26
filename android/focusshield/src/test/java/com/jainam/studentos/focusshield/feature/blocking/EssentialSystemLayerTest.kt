package com.jainam.studentos.focusshield.feature.blocking

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.view.inputmethod.InputMethodManager
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33])
class EssentialSystemLayerTest {

    private val packageManager = mockk<PackageManager>()
    private val inputMethodManager = mockk<InputMethodManager>()
    private val context = mockk<Context>()

    @Before
    fun setUp() {
        every { context.packageManager } returns packageManager
        every { context.getSystemService(Context.INPUT_METHOD_SERVICE) } returns inputMethodManager
        every { context.getSystemService(Context.TELECOM_SERVICE) } returns null
        every { inputMethodManager.enabledInputMethodList } returns emptyList()
        every {
            packageManager.queryIntentActivities(
                any<Intent>(),
                any<PackageManager.ResolveInfoFlags>(),
            )
        } returns emptyList()
        every {
            packageManager.resolveActivity(
                any<Intent>(),
                any<PackageManager.ResolveInfoFlags>(),
            )
        } returns null
        every {
            packageManager.getApplicationInfo(
                any<String>(),
                any<PackageManager.ApplicationInfoFlags>(),
            )
        } throws PackageManager.NameNotFoundException("missing")
    }

    @Test
    fun apexPackageInstallerLookupFailureDoesNotEscape() {
        every {
            packageManager.getInstallerPackageName("com.google.android.photopicker")
        } throws IllegalArgumentException("Unknown package")

        val layer = EssentialSystemLayer(context)

        assertNull(layer.checkPackage("com.google.android.photopicker"))
        verify(exactly = 1) {
            packageManager.getInstallerPackageName("com.google.android.photopicker")
        }
    }

    @Test
    fun unexpectedPackageManagerFailureFailsOpenWithoutThrowing() {
        every {
            packageManager.resolveActivity(
                any<Intent>(),
                any<PackageManager.ResolveInfoFlags>(),
            )
        } throws IllegalArgumentException("Unknown package")

        val layer = EssentialSystemLayer(context)

        assertEquals(
            AllowReason.SYSTEM_CRITICAL,
            layer.checkPackage("com.google.android.photopicker"),
        )
    }
}
