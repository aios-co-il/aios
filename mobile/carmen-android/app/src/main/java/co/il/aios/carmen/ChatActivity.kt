package co.il.aios.carmen

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Outline
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.text.Editable
import android.text.SpannableString
import android.text.Spanned
import android.text.TextWatcher
import android.text.method.LinkMovementMethod
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.text.style.URLSpan
import android.util.Log
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewOutlineProvider
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TableLayout
import android.widget.TableRow
import android.widget.TextView
import android.widget.Toast
import android.widget.VideoView
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/**
 * The app's home (the chat tab): a conversation with Carmen, answered by the same brain
 * (`run-ai-agent`) as the system chat. A user with Claude projects picks above it whom to talk
 * to, each in its own conversation ([CarmenChat]). The composer holds all three ways in: typing,
 * the mic that dictates into the input, and the live conversation button, which shows while
 * nothing is typed; a live conversation's transcript joins this conversation when it ends.
 */
class ChatActivity : AppCompatActivity() {

    private lateinit var list: LinearLayout
    private lateinit var scroll: ScrollView
    private lateinit var input: EditText
    private lateinit var send: ImageButton
    private lateinit var mic: ImageButton
    private lateinit var dictation: ChatDictation
    private lateinit var preview: LiveDictationPreview
    // The dictation whose words the input shows, until its transcript lands or the user takes them over.
    private var dictated: DictatedText? = null
    private var transcribing = false
    private lateinit var suggestion: TypingSuggestion
    private lateinit var strip: LinearLayout
    private lateinit var stripScroll: HorizontalScrollView

    /** A message on its way: what was typed and the pictures uploaded for it. */
    private class Outgoing(val text: String, val pictures: List<AttachedPicture>)

    /** Messages typed while Carmen answered: shown faded, sent one by one once she is free. */
    private val waiting = ArrayDeque<Pair<Outgoing, View>>()
    private var typing: TypingRow? = null
    private val workingCue by lazy { ChatWorkingCue(this) }
    private lateinit var voice: AssistantVoice
    private lateinit var headerMotion: AvatarMotion
    private lateinit var callMode: ChatCallMode
    private val live = LivePermissions(this)
    private val wakeWord = WakeWordSwitch(this, live) { showProjects() }
    private val inbox = ProjectInbox()
    private val sync by lazy { ThreadSync(account) }
    private lateinit var account: AiosAccount

    /** The conversation the list shows, and its messages there; the rest join in [showNew]. */
    private var shownChat: ChatThread? = null
    private var shownProject: ProjectRoute? = null
    private var shown: List<CarmenChat.Message> = emptyList()
    private var greeted = false

    /** The project at work on its answer, under the messages. */
    private var waitingRow: TypingRow? = null

    /**
     * The system photo picker: no storage permission, the user hands over only what they pick.
     * The picker takes at least two; [onPicked] keeps what still fits.
     */
    private val pickPictures = registerForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(PictureLimits.CONTRACT.maxPictures.coerceAtLeast(2)),
    ) { uris -> onPicked(uris) }

    /** A PDF, a recording or a video from the system file picker, read through [onFilePicked]. */
    private val pickPdf = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { onFilePicked(it, AttachKind.PDF) }
    }
    private val pickAudio = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { onFilePicked(it, AttachKind.AUDIO) }
    }
    private val pickVideo = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { onFilePicked(it, AttachKind.VIDEO) }
    }

    private enum class AttachKind { PDF, AUDIO, VIDEO }

    /** Whether the last bubble added was the user's, so a change of speaker gets more room. */
    private var lastMine: Boolean? = null

    private val askMicrophone = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startDictation() else Toast.makeText(this, R.string.chat_mic_denied, Toast.LENGTH_LONG).show()
    }

    private val chatsChanged: () -> Unit = { showNew() }

    private val picturesChanged: () -> Unit = {
        showAttached()
        refreshSendButton()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_chat)
        account = AiosAccount(applicationContext)
        keepClearOfSystemBars(withKeyboard = true)
        list = findViewById(R.id.chat_list)
        scroll = findViewById(R.id.chat_scroll)
        input = findViewById(R.id.chat_input)
        send = findViewById(R.id.chat_send)
        mic = findViewById(R.id.chat_mic)
        dictation = ChatDictation(
            this,
            onLimitReached = { runOnUiThread { stopDictation() } },
            onSound = { sound, length -> preview.feed(sound, length) },
        )
        preview = LiveDictationPreview(this) { words -> showDictated(words) }
        mic.setOnClickListener { onMicTapped() }
        suggestion = TypingSuggestion(
            account,
            row = findViewById(R.id.chat_suggestion_row),
            label = findViewById(R.id.chat_suggestion),
            dismiss = findViewById(R.id.chat_suggestion_dismiss),
        ) { fixed ->
            input.setText(fixed)
            input.setSelection(input.length())
        }
        strip = findViewById(R.id.chat_pictures)
        stripScroll = findViewById(R.id.chat_pictures_scroll)
        bindTabs(AppTab.CHAT)
        // Back from the home leaves the app as it is, the other tabs included.
        onBackPressedDispatcher.addCallback(this, object : androidx.activity.OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                moveTaskToBack(true)
            }
        })
        // The organization is picked in settings; the header is the assistant, who breathes.
        val headerAvatar = findViewById<ImageView>(R.id.chat_avatar).apply {
            // A round face with a soft shadow, so she stands out of the window behind her.
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
            }
            clipToOutline = true
        }
        headerMotion = AvatarMotion(headerAvatar)
        callMode = ChatCallMode(this, headerAvatar)
        // The name under the avatar opens the menu; the avatar itself keeps the skin picker.
        headerAvatar.setOnClickListener { pickLiloSkin() }
        findViewById<View>(R.id.chat_name).setOnClickListener(::showHeaderMenu)
        send.setOnClickListener { onSendTapped() }
        findViewById<ImageButton>(R.id.chat_attach).setOnClickListener { onAttachTapped() }
        input.setOnEditorActionListener { _, action, _ ->
            (action == EditorInfo.IME_ACTION_SEND).also { if (it) onSendTapped() }
        }
        input.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                // Sent, cleared or edited: the words are the user's now, and the old ones stay away.
                if (dictated?.isIntact(input.text.toString()) == false) dropDictation()
                // Dictated words are fixed on the server already.
                if (dictated == null) suggestion.onTyped(input.text.toString()) else suggestion.clear()
                refreshSendButton()
            }
        })
        CarmenChat.onPicturesChanged = picturesChanged
        showAttached()
        showConversation()
        refreshSendButton()
        // First open after sign-in: turn on wake word listening, as the app is for.
        if (!ListeningPrefs.wasChosen(this)) live.withMic { WakeWordService.start(this) }
    }

    override fun onResume() {
        super.onResume()
        WakeWordService.resumeIfEnabled(this)
        wakeWord.start()
        headerMotion.start()
        callMode.start()
        // Carmen's style and the stored voice may have changed on the web; the next call speaks in it.
        OrganizationPicker.refreshFor(this, account, ::showLook) {}
        CarmenChat.onChanged = chatsChanged
        showNew()
        CarmenChat.refreshRoutes(account)
        inbox.start()
        sync.start()
        if (!ChatCallMode.inCall(CarmenSession.snapshot.state)) ChatInputFocus.ready(window, input)
    }

    override fun onPause() {
        workingCue.stopAll()
        headerMotion.stop()
        callMode.stop()
        wakeWord.stop()
        inbox.stop()
        sync.stop()
        if (CarmenChat.onChanged === chatsChanged) CarmenChat.onChanged = null
        super.onPause()
    }

    /**
     * Brings the screen in line with the conversation: the messages the list does not show yet
     * (one just added, a call's transcript, a project's answer), or all of it when another
     * conversation took its place.
     */
    private fun showNew() {
        CarmenChat.open(account)
        val chat = CarmenChat.current
        if (chat !== shownChat || chat.project != shownProject || !continuesShown(chat.messages)) return showConversation()
        if (shown.size == chat.messages.size && (waitingRow == null) == (chat.waitingLine == null)) return showProjects()

        waitingRow?.let(::removeRow)
        waitingRow = null
        chat.messages.drop(shown.size).fold(shown.lastOrNull()) { previous, message ->
            addBubble(message, previous)
            message
        }
        shown = chat.messages.toList()
        if (chat.waitingLine != null) waitingRow = addCheckingRow()
        showProjects()
    }

    /** Whether [messages] only add to the list on screen, so it need not be drawn again. */
    private fun continuesShown(messages: List<CarmenChat.Message>): Boolean {
        // The greeting is for an empty conversation; what was said elsewhere takes its place.
        if (greeted && messages.firstOrNull()?.surface != null) return false
        return messages.size >= shown.size && shown.indices.all { SharedThread.looksSame(shown[it], messages[it]) }
    }

    private fun addCheckingRow(): TypingRow = addTypingRow(voice.line(getString(R.string.chat_checking)))

    /** The conversation's name and hint, with Carmen's avatar in the organization's style as last read. */
    private fun showLook() {
        val project = CarmenChat.current.project
        CarmenLook.showAvatar(findViewById(R.id.chat_avatar), project)
        val before = waitingRow?.let { voice }
        voice = CarmenLook.voice(this)
        // A row that already waits speaks in the new voice too.
        if (before != null && before != voice) {
            waitingRow?.let(::removeRow)
            waitingRow = addCheckingRow()
        }
        input.hint = voice.copy(name = project?.label ?: voice.name).line(getString(R.string.chat_hint))
        showProjects()
    }

    /** A tap on לילו in the header: the skin she wears, or each project's own ([LiloSkins]). */
    private fun pickLiloSkin() {
        if (!CarmenLook.isLilo(this)) return
        val skins = LiloSkins.Skin.entries
        AlertDialog.Builder(this)
            .setTitle(R.string.lilo_skin_title)
            .setSingleChoiceItems(skins.map { getString(it.label) }.toTypedArray(), skins.indexOf(LiloSkins.chosen(this))) { dialog, which ->
                dialog.dismiss()
                LiloSkins.choose(this, skins[which])
                findViewById<View>(R.id.chat_avatar).performHapticFeedback(HapticFeedbackConstants.CONFIRM)
                showLook()
                // The avatars beside her answers wear the new skin too.
                showConversation()
            }
            .show()
    }

    /** The whole conversation from the start, or its greeting when there is none yet. */
    private fun showConversation() {
        CarmenChat.open(account)
        val chat = CarmenChat.current
        shownChat = chat
        shownProject = chat.project
        showLook()
        waitingRow?.let(::removeRow)
        waitingRow = null
        list.removeAllViews()
        lastMine = null
        shown = emptyList()
        greeted = false
        showNew()
        if (chat.messages.isEmpty()) {
            greeted = true
            val greeting = if (chat.project == null) R.string.chat_greeting else R.string.chat_project_greeting
            val name = chat.project?.label ?: voice.name
            addBubble(CarmenChat.Message(CarmenChat.Role.CARMEN, voice.copy(name = name).line(getString(greeting))))
        }
    }

    /**
     * The name under the avatar is the menu: the open conversation's name with ▾, and a badge
     * with how many messages wait unread in the others.
     */
    private fun showProjects() {
        val choices = CarmenChat.choices()
        val current = choices.firstOrNull { it.project?.id == CarmenChat.selectedKey }
        val name = current?.project?.label ?: CarmenChat.current.project?.label ?: voice.name
        val unread = choices.filter { it !== current }.sumOf { it.unread }
        findViewById<TextView>(R.id.chat_name).apply {
            text = UnreadBadge.label(context, getString(R.string.chat_project_menu, name), unread)
            contentDescription = UnreadBadge.spoken(context, name, unread)
        }
    }

    /** Whom to talk to, names only, below them the wake word switch, then the full system (web app). */
    private fun showHeaderMenu(anchor: View) {
        val choices = CarmenChat.choices()
        val menu = PopupMenu(this, anchor, Gravity.CENTER_HORIZONTAL)
        if (choices.size > 1) {
            choices.forEachIndexed { index, choice ->
                val name = choice.project?.label ?: voice.name
                menu.menu.add(PROJECTS_GROUP, index, index, UnreadBadge.label(this, name, choice.unread))
                    .contentDescription = UnreadBadge.spoken(this, name, choice.unread)
            }
        }
        menu.menu.add(WAKE_GROUP, WAKE_ITEM, choices.size, R.string.chat_wake_switch).apply {
            isCheckable = true
            isChecked = wakeWord.isOn
        }
        menu.menu.add(WEB_GROUP, WEB_ITEM, choices.size + 1, R.string.chat_open_full_system)
        menu.setOnMenuItemClickListener { item ->
            when (item.groupId) {
                WAKE_GROUP -> wakeWord.set(!wakeWord.isOn)
                WEB_GROUP -> startActivity(Intent(this, CommandCenterActivity::class.java))
                else -> onProjectTapped(choices[item.itemId].project)
            }
            true
        }
        menu.show()
    }

    /** Moves to that conversation; not while an answer is written, which ends where it began. */
    private fun onProjectTapped(project: ProjectRoute?) {
        if (CarmenChat.busy) {
            Toast.makeText(this, R.string.chat_project_busy, Toast.LENGTH_SHORT).show()
            return
        }
        CarmenChat.select(project?.id)
        showNew()
    }

    /** Leaving the screen drops a recording in progress and gives the microphone back. */
    override fun onStop() {
        if (dictation.recording) dropDictation()
        super.onStop()
    }

    override fun onDestroy() {
        if (CarmenChat.onPicturesChanged === picturesChanged) CarmenChat.onPicturesChanged = null
        suggestion.clear()
        super.onDestroy()
    }

    /**
     * The send button: sends, or while Carmen answers queues the message; with nothing typed or
     * attached while she answers it stops her (she stops before her next step and says what she did).
     * A message waits for its pictures: it is not sent while one still uploads.
     */
    private fun onSendTapped() {
        val text = input.text.toString().trim()
        if (text.isEmpty() && CarmenChat.pending.pictures.isEmpty()) {
            when {
                CarmenChat.busy -> stopAnswer()
                CarmenChat.pending.uploading > 0 -> showStillUploading()
                dictation.recording || transcribing -> Unit
                else -> live.withMic { WakeWordService.talk(this, CarmenChat.current.project?.word) }
            }
            return
        }
        val pictures = CarmenChat.pending.take() ?: return showStillUploading()
        // The question is felt as asked: a light tap in the hand.
        send.performHapticFeedback(HapticFeedbackConstants.CONFIRM)

        // Not text.clear(): setText also restarts the keyboard, which may hold words it would type again.
        input.setText("")
        ChatInputFocus.sent(window, input)
        showAttached()
        val outgoing = Outgoing(text, pictures)
        if (CarmenChat.busy) {
            val pending = messageView(text, pictures.map { it.thumbnail }, mine = true).apply { alpha = 0.55f }
            list.addView(pending, rowParams(mine = true))
            ChatInputFocus.scrollToEnd(scroll)
            waiting.addLast(outgoing to pending)
            return
        }
        sendMessage(outgoing)
    }

    private fun sendMessage(outgoing: Outgoing) {
        val chat = CarmenChat.current
        val history = chat.history()
        val question = chat.question(outgoing.text, outgoing.pictures.size)
        CarmenChat.add(chat, CarmenChat.Role.USER, outgoing.text, outgoing.pictures.map { it.thumbnail })
        showNew()
        val row = addTypingRow().also { typing = it }
        CarmenChat.busy = true
        refreshSendButton()
        val brain = chat.brain(account)
        thread(name = "carmen-chat") {
            val phone = PhoneActions(applicationContext)
            val answer = brain.ask(question, history, outgoing.pictures.map { it.picture }, phone) { partial ->
                val handOff = ChatHandOff.projectOf(partial) != null
                if (partial.isNotBlank() && !handOff) runOnUiThread { row.bubble.text = partial }
            }
            runOnUiThread {
                CarmenChat.busy = false
                typing = null
                removeRow(row)
                CarmenChat.answered(chat, answer)
                refreshSendButton()
                sendNextWaiting()
            }
        }
    }

    private fun removeRow(row: TypingRow) {
        workingCue.release()
        row.video?.stopPlayback()
        list.removeView(row.row)
    }

    /** The oldest message typed while Carmen answered, now that she is free. */
    private fun sendNextWaiting() {
        val (outgoing, pending) = waiting.removeFirstOrNull() ?: return
        list.removeView(pending)
        sendMessage(outgoing)
    }

    private fun stopAnswer() {
        typing?.bubble?.text = voice.line(getString(R.string.chat_stopping))
        val brain = CarmenChat.current.brain(account)
        thread(name = "carmen-chat-stop") {
            if (!brain.stop()) {
                runOnUiThread { Toast.makeText(this, R.string.chat_stop_failed, Toast.LENGTH_SHORT).show() }
            }
        }
    }

    /**
     * With nothing typed or attached: stop while Carmen answers, the live conversation otherwise.
     * Send when there is a message. Uploads still running do not hide the stop: the message
     * cannot go before they end anyway.
     */
    private fun refreshSendButton() {
        val empty = input.text.isNullOrBlank() && CarmenChat.pending.pictures.isEmpty()
        val (icon, label) = when {
            empty && CarmenChat.busy -> R.drawable.ic_stop to R.string.chat_stop
            empty -> R.drawable.ic_live to R.string.chat_live
            else -> R.drawable.ic_send to R.string.chat_send
        }
        send.setImageResource(icon)
        send.contentDescription = getString(label)
    }

    /** The mic button: starts dictation (asking for the microphone once), or ends it. */
    private fun onMicTapped() {
        when {
            transcribing -> return
            dictation.recording -> stopDictation()
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED -> startDictation()
            else -> askMicrophone.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    /** The wake word steps aside while the chat records, as it does for the Command Center. */
    private fun startDictation() {
        WakeWordService.send(this, WakeWordService.ACTION_APP_MIC)
        runCatching { dictation.start() }.onSuccess {
            dictated = DictatedText(input.text.toString())
            suggestion.clear()
            preview.start()
        }.onFailure {
            Log.w(TAG, "Starting dictation failed", it)
            WakeWordService.send(this, WakeWordService.ACTION_APP_MIC_DONE)
            Toast.makeText(this, R.string.chat_mic_failed, Toast.LENGTH_SHORT).show()
        }
        refreshMic()
    }

    /** Ends the recording and puts its text in the input, after what was already typed. */
    private fun stopDictation() {
        if (!dictation.recording) return
        preview.stop()
        val heardLive = preview.text
        val audio = dictation.stop()
        WakeWordService.send(this, WakeWordService.ACTION_APP_MIC_DONE)
        val take = dictated
        if (audio == null) {
            dictated = null
            refreshMic()
            return
        }
        transcribing = true
        refreshMic()
        thread(name = "carmen-chat-dictation") {
            val result = runCatching { account.transcribe(audio) }
            audio.delete()
            runOnUiThread {
                // Dropped meanwhile: the user sent or edited the words, or dictates again.
                if (isDestroyed || dictated !== take) return@runOnUiThread
                transcribing = false
                // The accurate transcript replaces the live words; if it fails, the live words stay.
                result.onSuccess { text -> showDictated(text) }.onFailure {
                    Log.w(TAG, "Dictation failed", it)
                    if (heardLive.isBlank()) Toast.makeText(this, R.string.chat_dictation_failed, Toast.LENGTH_SHORT).show()
                }
                dictated = null
                refreshMic()
            }
        }
    }

    /** The dictated words so far, in place of the ones shown before. */
    private fun showDictated(words: String) {
        val text = dictated?.withWords(words, input.text.toString()) ?: return
        input.setText(text)
        input.setSelection(input.length())
    }

    /** Ends dictation and leaves the input as it is: nothing more of this take reaches it. */
    private fun dropDictation() {
        dictated = null
        transcribing = false
        if (dictation.recording) {
            preview.stop()
            dictation.cancel()
            WakeWordService.send(this, WakeWordService.ACTION_APP_MIC_DONE)
        }
        refreshMic()
    }

    /** Mic while idle, stop while recording, dimmed while the recording is transcribed. */
    private fun refreshMic() {
        val recording = dictation.recording
        mic.setImageResource(if (recording) R.drawable.ic_stop else R.drawable.ic_mic)
        mic.contentDescription = getString(
            when {
                recording -> R.string.chat_dictate_stop
                transcribing -> R.string.chat_dictating
                else -> R.string.chat_dictate
            },
        )
        mic.isEnabled = !transcribing
        mic.alpha = if (transcribing) 0.4f else 1f
    }

    /** One clip for every file: a picture, a PDF, a recording or a video. */
    private fun onAttachTapped() {
        PopupMenu(this, findViewById(R.id.chat_attach)).apply {
            menu.add(0, 0, 0, R.string.chat_attach_picture)
            menu.add(0, 1, 1, R.string.chat_attach_pdf)
            menu.add(0, 2, 2, R.string.chat_attach_audio)
            menu.add(0, 3, 3, R.string.chat_attach_video)
            setOnMenuItemClickListener { item ->
                when (item.itemId) {
                    0 -> pickPicturesIfRoom()
                    1 -> if (hasPictureRoom()) pickPdf.launch(arrayOf("application/pdf"))
                    2 -> pickAudio.launch(arrayOf("audio/*"))
                    else -> if (hasPictureRoom()) pickVideo.launch(arrayOf("video/*"))
                }
                true
            }
        }.show()
    }

    /** Puts [words] after what is already typed, ready to edit and send. */
    private fun addToInput(words: String) {
        val typed = input.text.toString().trimEnd()
        input.setText(if (typed.isEmpty()) words else "$typed\n$words")
        input.setSelection(input.text.length)
    }

    private fun hasPictureRoom(): Boolean = (CarmenChat.pending.room > 0).also { if (!it) showPictureLimit() }

    /** Opens the photo picker for pictures only, unless the message already holds as many as it may. */
    private fun pickPicturesIfRoom() {
        if (!hasPictureRoom()) return
        pickPictures.launch(
            PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly).build(),
        )
    }

    /**
     * A PDF's first pages and a video's frames join the message as pictures; a recording (and a
     * video's sound) is transcribed into the text box, so the user sees what goes before sending.
     * The PDF itself is uploaded too, and the message waits for it: sent earlier, a request about
     * "this document" would find the PDF attached before it.
     */
    private fun onFilePicked(uri: Uri, kind: AttachKind) {
        Toast.makeText(this, R.string.chat_file_reading, Toast.LENGTH_SHORT).show()
        val room = CarmenChat.pending.room
        val app = applicationContext
        val held = kind == AttachKind.PDF && CarmenChat.hold()
        thread(name = "carmen-chat-file") {
            val original = if (kind == AttachKind.PDF) runCatching { ChatFiles.uploadOriginal(app, account, uri) } else null
            val pictures = runCatching {
                when (kind) {
                    AttachKind.PDF -> ChatFiles.pdfPages(app, uri, room)
                    AttachKind.VIDEO -> ChatFiles.videoFrames(app, uri, room)
                    AttachKind.AUDIO -> emptyList()
                }
            }
            val heard = if (kind == AttachKind.PDF) null else runCatching {
                ChatFiles.transcript(app, account, uri, MAX_TRANSCRIBED_BYTES)
            }
            runOnUiThread {
                if (held) CarmenChat.release()
                if (isDestroyed) return@runOnUiThread
                original?.onFailure {
                    Log.w(TAG, "Uploading a picked PDF failed", it)
                    val why = if (it is ChatFiles.PdfTooLarge) R.string.chat_pdf_too_large else R.string.chat_pdf_not_kept
                    Toast.makeText(this, why, Toast.LENGTH_LONG).show()
                }
                pictures.onSuccess { if (it.isNotEmpty()) CarmenChat.attachRendered(this, it) }
                    .onFailure { Log.w(TAG, "Reading a picked file failed", it) }
                heard?.onFailure { Log.w(TAG, "Transcribing a picked file failed", it) }
                val words = heard?.getOrNull()
                if (!words.isNullOrBlank()) {
                    val name = ChatFiles.displayName(this, uri, "")
                    addToInput(getString(R.string.chat_file_transcript).replace("{name}", name) + "\n" + words)
                }
                val readNothing = pictures.getOrNull().isNullOrEmpty() && words.isNullOrBlank()
                if (readNothing) Toast.makeText(this, R.string.chat_file_failed, Toast.LENGTH_LONG).show()
            }
        }
    }

    /** Uploads the picked pictures that still fit the message, and says when some did not. */
    private fun onPicked(uris: List<Uri>) {
        if (CarmenChat.attach(this, uris) < uris.size) showPictureLimit()
    }

    private fun showPictureLimit() {
        val text = getString(R.string.chat_pictures_limit).replace("{max}", PictureLimits.CONTRACT.maxPictures.toString())
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show()
    }

    private fun showStillUploading() {
        Toast.makeText(this, R.string.chat_pictures_uploading, Toast.LENGTH_SHORT).show()
    }

    /** The strip above the input: each uploaded picture (a tap removes it), then one spinner per upload. */
    private fun showAttached() {
        strip.removeAllViews()
        val size = dp(STRIP_THUMBNAIL_DP)
        CarmenChat.pending.pictures.forEach { picture ->
            strip.addView(removableThumbnail(picture), LinearLayout.LayoutParams(size, size).apply { marginEnd = dp(8) })
        }
        repeat(CarmenChat.pending.uploading) {
            strip.addView(ProgressBar(this), LinearLayout.LayoutParams(size, size).apply { marginEnd = dp(8) })
        }
        stripScroll.visibility = if (strip.childCount > 0) View.VISIBLE else View.GONE
    }

    private fun removableThumbnail(picture: AttachedPicture): View = FrameLayout(this).apply {
        contentDescription = getString(R.string.chat_picture_remove)
        addView(thumbnailView(picture.thumbnail), FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        addView(
            TextView(context).apply {
                text = "✕"
                textSize = 12f
                gravity = Gravity.CENTER
                setTextColor(getColor(R.color.carmen_text))
                setBackgroundResource(R.drawable.picture_remove_badge)
            },
            FrameLayout.LayoutParams(dp(20), dp(20), Gravity.TOP or Gravity.START),
        )
        setOnClickListener {
            CarmenChat.pending.remove(picture)
            picturesChanged()
        }
    }

    /** A picture's thumbnail with rounded corners. */
    private fun thumbnailView(thumbnail: Bitmap): ImageView = ImageView(this).apply {
        setImageBitmap(thumbnail)
        scaleType = ImageView.ScaleType.CENTER_CROP
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) = outline.setRoundRect(0, 0, view.width, view.height, dp(8).toFloat())
        }
        clipToOutline = true
    }

    /**
     * Carmen's reply while it is written: beside a bubble that fills in live, her small working
     * loop in the character style, or her orb in the orb style.
     */
    private class TypingRow(val row: LinearLayout, val video: VideoView?, val bubble: TextView)

    private fun addTypingRow(words: String = ""): TypingRow {
        val size = dp(44)
        val video = if (CarmenLook.isCharacter(this)) workingLoop() else null
        val face: View = video ?: ImageView(this).also { CarmenLook.showAvatar(it, CarmenChat.current.project) }
        // Every look shows itself at work (לילו, זומי, Carmen, the Mini Me, the orb) instead of a "writing…" line.
        val bubble = bubbleView(WorkingDots.frame(words, 0), mine = false).apply {
            maxWidth = resources.displayMetrics.widthPixels * 3 / 4
        }
        WorkingDots.start(face, bubble, words)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(face, LinearLayout.LayoutParams(size, size).apply { marginEnd = dp(8) })
            addView(bubble, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        }
        list.addView(row, rowParams(mine = false))
        workingCue.hold()
        ChatInputFocus.scrollToEnd(scroll)
        return TypingRow(row, video, bubble)
    }

    /** The character's silent working clip, clipped to a circle. */
    private fun workingLoop(): VideoView = VideoView(this).apply {
        setVideoURI(Uri.parse("android.resource://$packageName/${resources.getIdentifier("carmen_working", "raw", packageName)}"))
        setOnPreparedListener { player ->
            player.isLooping = true
            player.setVolume(0f, 0f)
            start()
        }
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
        }
        clipToOutline = true
    }

    private fun addBubble(message: CarmenChat.Message, previous: CarmenChat.Message? = null) {
        SharedThread.markOf(previous, message)?.let { from -> list.addView(surfaceMark(from, message.at), LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(16) }) }
        val mine = message.role == CarmenChat.Role.USER
        val signed = if (mine) MessageAuthor.Signed(null, message.text) else MessageAuthor.split(message.text) { label, emoji -> CarmenChat.routeNamed(label, emoji) != null }
        val bubble = messageView(signed.body, message.pictures, mine)
        val project = signed.label?.let { CarmenChat.routeNamed(it, signed.emoji.orEmpty()) } ?: CarmenChat.current.project
        list.addView(if (mine) bubble else AuthorRow.wrap(this, bubble, project, signed.label ?: project?.label ?: voice.name), rowParams(mine).apply { if (!mine) width = LinearLayout.LayoutParams.MATCH_PARENT })
        ChatInputFocus.scrollToEnd(scroll)
    }

    /** The line above messages from another place: where they were said, and when. */
    private fun surfaceMark(from: Surface, at: Long): TextView = TextView(this).apply {
        val place = when (from) {
            Surface.WHATSAPP -> R.string.chat_from_whatsapp
            Surface.APP -> R.string.chat_from_app
            Surface.CALL -> R.string.chat_call_mark
            Surface.CLAUDE -> R.string.chat_from_claude
        }
        val time = SharedThread.timeOf(at, System.currentTimeMillis())
        text = if (time.isEmpty()) getString(place) else "${getString(place)} · $time"
        textSize = 12f
        gravity = Gravity.CENTER
        setTextColor(getColor(R.color.carmen_accent))
    }

    /** A message's bubble: its text, under the thumbnails of the pictures sent with it. */
    private fun messageView(text: String, thumbnails: List<Bitmap>, mine: Boolean): View {
        val blocks = ChatMarkdown.blocks(text)
        if (blocks.any { it is ChatMarkdown.Table }) return richView(blocks, thumbnails, mine)
        if (thumbnails.isEmpty()) return bubbleView(text, mine)
        val row = thumbnailRow(thumbnails)
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            contentDescription = getString(R.string.chat_pictures_sent).replace("{count}", thumbnails.size.toString())
            setBackgroundResource(if (mine) R.drawable.bubble_user else R.drawable.bubble_carmen)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            addView(row)
            if (text.isNotEmpty()) {
                addView(bubbleView(text, mine).apply {
                    background = null
                    setPadding(dp(4), dp(6), dp(4), 0)
                })
            }
        }
    }

    private fun thumbnailRow(thumbnails: List<Bitmap>): View {
        val size = dp(BUBBLE_THUMBNAIL_DP)
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            thumbnails.forEach { addView(thumbnailView(it), LinearLayout.LayoutParams(size, size).apply { marginEnd = dp(4) }) }
        }
    }

    /** A bubble of paragraphs and tables, under the thumbnails of its pictures. */
    private fun richView(blocks: List<ChatMarkdown.Block>, thumbnails: List<Bitmap>, mine: Boolean): View =
        LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(if (mine) R.drawable.bubble_user else R.drawable.bubble_carmen)
            setPadding(dp(8), dp(6), dp(8), dp(8))
            if (thumbnails.isNotEmpty()) addView(thumbnailRow(thumbnails))
            blocks.forEach { block ->
                val view = when (block) {
                    is ChatMarkdown.Paragraph -> bubbleView(block.text, mine).apply {
                        background = null
                        setPadding(dp(4), dp(4), dp(4), dp(2))
                    }
                    is ChatMarkdown.Table -> tableView(block)
                }
                addView(view, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(4)
                })
            }
        }

    private fun bubbleView(text: String, mine: Boolean): TextView = TextView(this).apply {
        val styled = styled(ChatMarkdown.inline(text), mine)
        this.text = styled
        textSize = 15f
        setLineSpacing(0f, 1.1f)
        // Links open on a tap; text without links can be selected and copied.
        if (styled.getSpans(0, styled.length, URLSpan::class.java).isEmpty()) setTextIsSelectable(true)
        else movementMethod = LinkMovementMethod.getInstance()
        setTextColor(getColor(if (mine) R.color.carmen_on_primary else R.color.carmen_text))
        setBackgroundResource(if (mine) R.drawable.bubble_user else R.drawable.bubble_carmen)
        val pad = dp(12)
        setPadding(pad, pad * 3 / 4, pad, pad * 3 / 4)
    }

    private fun rowParams(mine: Boolean) =
        LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            // RTL screen: the user's messages sit on the right, Carmen's on the left.
            gravity = if (mine) Gravity.START else Gravity.END
            // A change of speaker gets a little more room than two messages of one speaker.
            topMargin = dp(if (lastMine == null || lastMine == mine) SAME_SPEAKER_GAP_DP else SPEAKER_CHANGE_GAP_DP)
            lastMine = mine
        }

    /** Bold runs and tappable links of one paragraph. */
    private fun styled(inline: ChatMarkdown.Inline, mine: Boolean): SpannableString =
        SpannableString(inline.text).apply {
            val linkColor = getColor(if (mine) R.color.carmen_on_primary else R.color.carmen_link)
            inline.spans.forEach { span ->
                if (span.bold) setSpan(StyleSpan(Typeface.BOLD), span.start, span.end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                span.url?.let {
                    setSpan(URLSpan(it), span.start, span.end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    setSpan(ForegroundColorSpan(linkColor), span.start, span.end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
            }
        }

    /** A table of an answer (a daily update): soft lines, a bold header, scrolling sideways when wide. */
    private fun tableView(table: ChatMarkdown.Table): View {
        val grid = TableLayout(this).apply {
            setBackgroundColor(getColor(R.color.carmen_line))
            setPadding(1, 1, 1, 1)
        }
        (listOf(table.header) + table.rows).forEachIndexed { index, cells ->
            val row = TableRow(this)
            cells.forEach { cell ->
                row.addView(TextView(this).apply {
                    text = cell
                    textSize = 13f
                    setTextColor(getColor(if (index == 0) R.color.carmen_link else R.color.carmen_text))
                    if (index == 0) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                    setBackgroundColor(getColor(if (index == 0) R.color.carmen_background else R.color.carmen_card))
                    setPadding(dp(8), dp(5), dp(8), dp(5))
                }, TableRow.LayoutParams().apply { setMargins(1, 1, 1, 1) })
            }
            grid.addView(row)
        }
        return HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(grid)
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private companion object {
        const val TAG = "ChatActivity"
        const val STRIP_THUMBNAIL_DP = 56
        const val PROJECTS_GROUP = 0
        const val WAKE_GROUP = 1
        const val WAKE_ITEM = 1000
        const val WEB_GROUP = 2
        const val WEB_ITEM = 1001
        // Four of these fit a narrow phone's bubble in one row.
        const val BUBBLE_THUMBNAIL_DP = 64
        const val SAME_SPEAKER_GAP_DP = 6
        const val SPEAKER_CHANGE_GAP_DP = 12
        // transcribe-voice's limit (MAX_TRANSCRIBE_AUDIO_BYTES).
        const val MAX_TRANSCRIBED_BYTES = 10L * 1024 * 1024
    }
}
