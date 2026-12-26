package co.il.aios.carmen

import android.media.AudioDeviceInfo.TYPE_BLE_HEADSET
import android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO
import android.media.AudioDeviceInfo.TYPE_BUILTIN_EARPIECE
import android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
import android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CallDevicePickTest {

    @Test
    fun bluetoothBeatsWiredAndTheLoudspeaker() {
        assertEquals(2, CallDevicePick.best(listOf(TYPE_BUILTIN_SPEAKER, TYPE_WIRED_HEADSET, TYPE_BLUETOOTH_SCO)))
    }

    @Test
    fun leAudioEarbudsAreUsedNotTheLoudspeaker() {
        // The old picker knew only classic SCO, so LE Audio earbuds sent the call to the loudspeaker.
        assertEquals(1, CallDevicePick.best(listOf(TYPE_BUILTIN_SPEAKER, TYPE_BLE_HEADSET, TYPE_BUILTIN_EARPIECE)))
        assertTrue(CallDevicePick.isBluetooth(TYPE_BLE_HEADSET))
    }

    @Test
    fun noHeadsetMeansTheLoudspeaker() {
        assertEquals(1, CallDevicePick.best(listOf(TYPE_BUILTIN_EARPIECE, TYPE_BUILTIN_SPEAKER)))
        assertFalse(CallDevicePick.isBluetooth(TYPE_BUILTIN_SPEAKER))
        assertNull(CallDevicePick.best(listOf(TYPE_BUILTIN_EARPIECE)))
    }
}
