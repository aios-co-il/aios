package co.il.aios.carmen

import android.media.AudioDeviceInfo

/**
 * Which device a live call talks through: a Bluetooth headset or car first (classic SCO or
 * LE Audio), then a wired or USB headset, then the loudspeaker. Pure, so the order is tested
 * without a phone.
 */
object CallDevicePick {
    private val ORDER = listOf(
        AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
        AudioDeviceInfo.TYPE_BLE_HEADSET,
        AudioDeviceInfo.TYPE_HEARING_AID,
        AudioDeviceInfo.TYPE_WIRED_HEADSET,
        AudioDeviceInfo.TYPE_USB_HEADSET,
        AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
    )

    /** The index in [types] of the device to use, or null when none of them fits a call. */
    fun best(types: List<Int>): Int? = ORDER.firstNotNullOfOrNull { wanted ->
        types.indexOf(wanted).takeIf { it >= 0 }
    }

    /** True for a device that carries the call over Bluetooth. */
    fun isBluetooth(type: Int): Boolean =
        type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
            type == AudioDeviceInfo.TYPE_HEARING_AID
}
