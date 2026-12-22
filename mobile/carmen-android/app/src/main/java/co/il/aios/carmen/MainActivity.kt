package co.il.aios.carmen

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

/**
 * The launcher entry: sends a signed-in user with an organization to the chat, the app's home,
 * and anyone else to sign-in. Notifications open the app through here too.
 */
class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val account = AiosAccount(this)
        if (!account.isReady) {
            // Signed in without a tenant (an older build allowed it): start over from sign-in.
            if (account.isSignedIn) account.signOut()
            startActivity(Intent(this, SignInActivity::class.java))
        } else {
            Notifications.createChannels(this)
            startActivity(
                Intent(this, ChatActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_NO_ANIMATION),
            )
        }
        finish()
    }
}
