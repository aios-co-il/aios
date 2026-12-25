package co.il.aios.carmen

import android.content.Context
import android.content.Intent

/**
 * The call screen leaves recents and Back only moves it behind ([CarmenActivity]), so opening
 * the app while a call runs brings the call screen back, where it can be muted or ended.
 */
object CallReturn {

    fun opensCall(state: CarmenSession.State) = state != CarmenSession.State.ENDED

    /** Brings a running call's screen to the front; does nothing when no call runs. */
    fun ifRunning(context: Context) {
        if (!opensCall(CarmenSession.snapshot.state)) return
        context.startActivity(Intent(context, CarmenActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
