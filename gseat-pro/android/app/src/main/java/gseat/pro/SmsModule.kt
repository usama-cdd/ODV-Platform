package gseat.pro

import android.Manifest
import android.content.pm.PackageManager
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.PermissionListener

class SmsModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "SmsModule"
    }

    /**
     * Send SMS automatically without opening SMS app
     * Requires SEND_SMS permission
     */
    @ReactMethod
    fun sendSms(phoneNumber: String, message: String, promise: Promise) {
        // Check if we have SMS permission
        if (ContextCompat.checkSelfPermission(reactApplicationContext, Manifest.permission.SEND_SMS)
            != PackageManager.PERMISSION_GRANTED) {
            promise.reject("PERMISSION_DENIED", "SMS permission not granted. Please grant permission first.")
            return
        }

        // Send SMS
        try {
            val smsManager = SmsManager.getDefault()

            // If message is long, split into multiple parts
            if (message.length > 160) {
                val parts = smsManager.divideMessage(message)
                smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
            } else {
                smsManager.sendTextMessage(phoneNumber, null, message, null, null)
            }

            val result = Arguments.createMap().apply {
                putBoolean("success", true)
                putString("phoneNumber", phoneNumber)
                putString("message", "SMS sent successfully")
            }
            promise.resolve(result)

        } catch (e: Exception) {
            promise.reject("SMS_ERROR", "Failed to send SMS: ${e.message}", e)
        }
    }

    /**
     * Check if SMS permission is granted
     */
    @ReactMethod
    fun hasPermission(promise: Promise) {
        val hasPermission = ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.SEND_SMS
        ) == PackageManager.PERMISSION_GRANTED

        promise.resolve(hasPermission)
    }

    /**
     * Request SMS permission
     * Note: This now returns false and requires the app to use PermissionsAndroid from React Native
     */
    @ReactMethod
    fun requestPermission(promise: Promise) {
        val hasPermission = ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.SEND_SMS
        ) == PackageManager.PERMISSION_GRANTED

        if (hasPermission) {
            promise.resolve(true)
        } else {
            // Return false - app must use PermissionsAndroid.request() from JS
            promise.resolve(false)
        }
    }
}
