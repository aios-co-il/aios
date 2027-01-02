package co.il.aios.carmen

import android.content.Context
import androidx.core.content.edit
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import android.net.Uri
import androidx.core.net.toUri
import android.util.Base64
import android.util.Log
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.TimeUnit

/**
 * The signed-in AIOS user: Supabase Auth session (password sign-in, refresh) and the app's own
 * organization ([AppOrganization]), independent of the one the website has open. Every call
 * blocks, so callers run it off the main thread. Tokens stay in app-private storage.
 */
class AiosAccount(context: Context) {

    data class Session(val accessToken: String, val userId: String, val email: String, val tenantId: String)

    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** The chat screen's conversations kept on this phone. */
    val chats = ChatArchive(app)

    val isConfigured: Boolean get() = BuildConfig.SUPABASE_URL.isNotEmpty() && BuildConfig.SUPABASE_KEY.isNotEmpty()
    val email: String? get() = prefs.getString(KEY_EMAIL, null)
    val isSignedIn: Boolean get() = prefs.getString(KEY_REFRESH, null) != null

    /**
     * The organization the app works in, as last stored; its name is empty on a phone that
     * signed in before names were kept, until [fillOrganizationName]. Never blocks.
     */
    val organization: Organization?
        get() {
            val id = prefs.getString(KEY_TENANT, null) ?: return null
            return Organization(id, prefs.getString(KEY_TENANT_NAME, null).orEmpty(), prefs.getString(KEY_TENANT_SLUG, null))
        }

    /** Signed in with a tenant, the only state in which Carmen can work. */
    val isReady: Boolean get() = isSignedIn && prefs.getString(KEY_TENANT, null) != null

    /**
     * Whose stored picks this phone follows now ([StoredVoice.owner]), or null when signed out.
     * Read from storage without a request, so the main thread may ask.
     */
    val choiceOwner: String?
        get() {
            val userId = prefs.getString(KEY_USER, null)?.ifEmpty { null } ?: return null
            val tenantId = prefs.getString(KEY_TENANT, null) ?: return null
            return StoredVoice.owner(userId, tenantId)
        }

    /**
     * Signs in with an AIOS email and password and picks the app's first organization. It also
     * opens a second, independent session for the in-app web screen, so one sign-in covers both
     * without the two clients sharing (and racing to rotate) one refresh token.
     */
    fun signIn(email: String, password: String) {
        val body = JSONObject().put("email", email).put("password", password)
        completeSignIn(authRequest("password", body))
        prefs.edit { putString(KEY_WEB_SESSION, authRequest("password", body).toString()) }
    }

    /**
     * Google sign-in, in the phone's browser (Google refuses embedded web views) with PKCE.
     * It runs twice: first for the app, then — instantly, Google remembers the choice — for
     * the in-app web screen, so each client gets its own session, as with password sign-in.
     */
    fun googleSignInUrl(target: GoogleTarget): Uri {
        val verifier = randomUrlSafe(48)
        prefs.edit { putString(KEY_PKCE_PREFIX + target.name, verifier) }
        val challenge = urlSafe(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray()))
        return "${BuildConfig.SUPABASE_URL}/auth/v1/authorize".toUri().buildUpon()
            .appendQueryParameter("provider", "google")
            .appendQueryParameter("redirect_to", target.redirect)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "s256")
            .build()
    }

    /** Exchanges the code Supabase sent back to [GoogleTarget.redirect] for a session. */
    fun completeGoogleSignIn(target: GoogleTarget, code: String) {
        val verifier = prefs.getString(KEY_PKCE_PREFIX + target.name, null)
            ?: throw IOException("ההתחברות עם Google פגה, נסו שוב")
        prefs.edit { remove(KEY_PKCE_PREFIX + target.name) }
        val session = authRequest("pkce", JSONObject().put("auth_code", code).put("code_verifier", verifier))
        when (target) {
            GoogleTarget.APP -> completeSignIn(session)
            GoogleTarget.WEB -> prefs.edit { putString(KEY_WEB_SESSION, session.toString()) }
        }
    }

    enum class GoogleTarget(val redirect: String) {
        APP("${BuildConfig.AUTH_SCHEME}://auth/${BuildConfig.AUTH_PATH}app"),
        WEB("${BuildConfig.AUTH_SCHEME}://auth/${BuildConfig.AUTH_PATH}web"),
    }

    /** Stores the app's session and its first organization ([AppOrganization.signInTenant]). */
    private fun completeSignIn(session: JSONObject) {
        saveTokens(session, session.optJSONObject("user")?.optString("email").orEmpty())
        val organization = signInOrganization()
        if (organization == null) {
            // A session without a tenant cannot talk to Carmen: never leave the app signed in that way.
            signOut()
            throw IOException(NO_TENANT_MESSAGE)
        }
        storeOrganization(organization)
    }

    private fun randomUrlSafe(bytes: Int): String = urlSafe(ByteArray(bytes).also { SecureRandom().nextBytes(it) })

    private fun urlSafe(bytes: ByteArray): String =
        Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

    /** The Command Center page for the app's organization ([commandCenterUrl]). */
    fun webStartUrl(): String = commandCenterUrl(BuildConfig.WEB_URL, prefs.getString(KEY_TENANT_SLUG, null))

    /** The web session waiting to be handed to the in-app web screen, consumed once. */
    fun takeWebSession(): String? =
        prefs.getString(KEY_WEB_SESSION, null)?.also { prefs.edit { remove(KEY_WEB_SESSION) } }

    /** The web app's localStorage key for its session ([webStorageKey]); both use the same Supabase address. */
    fun webStorageKey(): String = webStorageKey(BuildConfig.SUPABASE_URL)

    /**
     * The app organization's Carmen style, [CarmenLook.ORBS] unless it chose another one the app
     * draws. Read through `carmen_org_avatar_style`, which checks membership: the table's own
     * policy shows only the organization the website has open.
     */
    fun carmenAvatarStyle(): String {
        val body = JSONObject().put("p_tenant_id", session().tenantId)
        return CarmenLook.parseStyle(JSONArray(rpc("carmen_org_avatar_style", body).ifEmpty { "[]" }))
    }

    /**
     * The character the user picked in the app's organization, from their own
     * `carmen_persona_choices` row (its policy shows each user only their own, in orgs they
     * belong to).
     */
    fun personaChoice(): PersonaChoice {
        val session = session()
        return PersonaChoice.parse(restGet(PersonaChoice.query(session.tenantId, session.userId)))
    }

    /**
     * Stores a finished voice call through `carmen_save_voice_conversation` ([VoiceMemory.saveRequest]
     * builds [body]) and returns the conversation's id. The function checks membership in the
     * app's organization: the table's own policies accept only the one the website has open.
     */
    fun saveVoiceConversation(body: JSONObject): String =
        VoiceMemory.conversationId(rpc("carmen_save_voice_conversation", body))

    /** Blocking. `carmen_project_replies` rows (a JSON array) for [body] ([ProjectReplies]). Throws on failure. */
    fun projectReplies(body: JSONObject): String = rpc("carmen_project_replies", body)

    /** Blocking. `carmen_project_thread` rows (a JSON array) for [body] ([SharedThread]). Throws on failure. */
    fun projectThread(body: JSONObject): String = rpc("carmen_project_thread", body)

    /** Blocking. Whether the user has their own Claude in the app's organization. Throws on failure. */
    fun hasOwnClaude(): Boolean = rpc("own_claude_label", ownOrganization()).trim() != "null"

    /** Blocking. `own_claude_thread` rows (a JSON array), as [projectThread]'s. Throws on failure. */
    fun ownClaudeThread(): String = rpc("own_claude_thread", ownOrganization().put("p_limit", SharedThread.LIMIT))

    private fun ownOrganization(): JSONObject = JSONObject().put("p_tenant_id", session().tenantId)

    /** Blocking. The organizations the user belongs to, in the server's order. Throws on a failed read. */
    fun organizations(): List<Organization> {
        val session = session()
        return AppOrganization.parseMemberships(restGet(AppOrganization.membershipsQuery(session.userId)))
    }

    /**
     * Blocking. Makes [tenantId] the app's organization from the next call or request, after
     * checking the user belongs to it, and returns it. Throws without changing anything when
     * they do not or the read fails. The website's organization stays as it is.
     */
    fun chooseOrganization(tenantId: String): Organization {
        val organization = organizations().firstOrNull { it.id == tenantId }
            ?: throw IOException(app.getString(R.string.organization_not_member))

        storeOrganization(organization)
        return organization
    }

    /** Blocking. Stores the app organization's name when the phone has none yet; true when it did. */
    fun fillOrganizationName(): Boolean {
        val current = organization ?: return false
        if (current.name.isNotEmpty()) return false
        session() // restGet sends the stored token: refresh it first.
        val read = AppOrganization.parseTenant(restGet(AppOrganization.tenantQuery(current.id))) ?: return false
        if (organization?.id != read.id) return false

        storeOrganization(read)
        return true
    }

    /**
     * The user's Mini Me set, from their own profile row (`profiles.minime_gender`,
     * `profiles.gender`), stamped with whose it is.
     */
    fun miniMeSet(): MiniMeSet.Stored {
        val session = session()
        val set = MiniMeSet.fromProfile(restGet("profiles?id=eq.${session.userId}&select=minime_gender,gender"))
        return MiniMeSet.Stored(StoredVoice.owner(session.userId, session.tenantId), set.value)
    }

    /**
     * The voice the user stored for Carmen in this organization (`carmen_user_choices`), read
     * as the user so they see only their own row.
     */
    fun carmenVoice(): StoredVoice.Row {
        val session = session()
        val rows = restGet(
            "$CHOICES_TABLE?$COLUMN_TENANT=eq.${session.tenantId}&$COLUMN_USER=eq.${session.userId}&select=$COLUMN_VOICE",
        )
        return StoredVoice.Row(StoredVoice.owner(session.userId, session.tenantId), StoredVoice.voiceOf(rows))
    }

    /**
     * Stores [voice] in the user's row (null clears the pick) and returns whose row it is.
     * With [expectedOwner], throws without writing when another user or organization signed in
     * since that owner's row was read.
     */
    fun saveCarmenVoice(voice: String?, expectedOwner: String? = null): String {
        val session = session()
        val owner = StoredVoice.owner(session.userId, session.tenantId)
        if (expectedOwner != null && owner != expectedOwner) {
            throw IOException("The signed-in account changed; the voice was not stored")
        }

        restWrite(
            "POST",
            "$CHOICES_TABLE?on_conflict=$COLUMN_TENANT,$COLUMN_USER",
            StoredVoice.rowBody(session.tenantId, voice),
            prefer = PREFER_UPSERT,
        )
        return owner
    }

    /** Blocking. The user's tasks in the app's organization for [filter] ([TaskList]). Throws on failure. */
    fun tasks(filter: TaskFilter, today: java.time.LocalDate): List<AppTask> =
        TaskList.parse(JSONArray(rpc("carmen_app_list_tasks", TaskList.listBody(session().tenantId, filter, today))))

    /** Blocking. Marks a task of the app's organization done or open again; throws when it was not changed. */
    fun setTaskDone(taskId: String, done: Boolean) {
        rpc("carmen_app_set_task_status", TaskList.statusBody(session().tenantId, taskId, done))
    }

    /** Blocking. Adds [task] to the app's organization and returns its id ([NewTaskForm]). Throws when refused. */
    fun createTask(task: NewTask): String =
        NewTaskForm.parseId(rpc("carmen_app_create_task", NewTaskForm.createBody(session().tenantId, task)))

    /** Blocking. The active campaigners of the app's organization a new task can be assigned to. */
    fun taskCampaigners(): List<TaskCampaigner> =
        NewTaskForm.parseCampaigners(JSONArray(rpc("carmen_app_task_campaigners", NewTaskForm.campaignersBody(session().tenantId))))

    /** Blocking. The recordings the user uploaded from the app to its organization ([RecordingList]). Throws on failure. */
    fun recordings(): List<AppRecording> {
        val rows = rpc("carmen_app_list_recordings", RecordingList.listBody(session().tenantId))
        return RecordingList.parse(JSONArray(rows), java.time.Instant.now())
    }

    /** Blocking. The transcript of one of [recordings]; throws when it has none. */
    fun recordingTranscript(recordingId: String): String {
        val body = RecordingList.transcriptBody(session().tenantId, recordingId)
        return RecordingList.parseText(rpc("carmen_app_recording_transcript", body))
            ?: throw IOException("The recording has no transcript")
    }

    /**
     * Blocking. Uploads [recording] to the user's app folder of [tenantId], reporting the
     * percent sent, and returns its path. The bucket's policy checks membership.
     */
    fun uploadRecording(tenantId: String, recording: PickedRecording, prefix: String = "", onPercent: (Int) -> Unit): String {
        val session = session()
        if (session.userId.isEmpty()) throw IOException("לא מחובר ל-AIOS")
        val path = RecordingList.storagePath(
            tenantId, session.userId, recording.name, recording.contentType, System.currentTimeMillis(), prefix,
        )
        val body = ProgressBody(recording.file, recording.contentType.toMediaType(), onPercent)
        store(RecordingList.BUCKET, path, body, session, recordingHttp)
        return path
    }

    /**
     * Blocking. The text of a phone call, which the server reads once and keeps nowhere
     * ([CallTranscript]). Throws [CallTranscriptRefused] when it gives none.
     */
    fun transcribeCall(recording: PickedRecording): String {
        val tenantId = session().tenantId
        val path = uploadRecording(tenantId, recording, CallTranscript.FILE_PREFIX) {}
        try {
            callFunction(CallTranscript.FUNCTION, CallTranscript.body(tenantId, path), callTranscriptHttp).use { response ->
                return CallTranscript.parse(response.code, response.body?.string().orEmpty())
            }
        } catch (error: IOException) {
            // The server removes the file it was asked about; this covers a request that never got there.
            runCatching { removeFiles(RecordingList.BUCKET, listOf(path), session()) }
                .onFailure { Log.w(TAG, "Removing a call's file failed", it) }
            throw error
        }
    }

    /** Blocking. Adds the row of an uploaded file ([uploadRecording]) in [tenantId] and returns its id. */
    fun createRecording(tenantId: String, path: String, topic: String): String =
        RecordingList.parseId(rpc("carmen_app_create_recording", RecordingList.createBody(tenantId, path, topic)))

    /** Blocking. Gives one of [recordings] the name the user typed. Throws when it was not stored. */
    fun renameRecording(recordingId: String, topic: String) {
        rpc("carmen_app_rename_recording", RecordingTargets.renameBody(session().tenantId, recordingId, topic))
    }

    /** Blocking. The clients or leads of the app's organization that match [search] and the user may see. */
    fun recordingTargets(kind: TargetKind, search: String): List<RecordingTarget> {
        val rows = rpc("carmen_app_recording_targets", RecordingTargets.searchBody(session().tenantId, kind, search))
        return RecordingTargets.parse(JSONArray(rows), kind)
    }

    /** Blocking. Assigns one of [recordings] to [target], or to nothing. Throws when it was not stored. */
    fun assignRecording(recordingId: String, target: RecordingTarget?) {
        rpc("carmen_app_assign_recording", RecordingTargets.assignBody(session().tenantId, recordingId, target))
    }

    /**
     * Blocking. Deletes [recording] for good: its files first, so a failure leaves a row the
     * user can delete again and never a file without one.
     */
    fun deleteRecording(recording: AppRecording) {
        val session = session()
        if (recording.filePaths.isNotEmpty()) removeFiles(RecordingList.BUCKET, recording.filePaths, session)
        rpc("carmen_app_delete_recording", RecordingTargets.deleteBody(session.tenantId, recording.id))
    }

    /**
     * Blocking. Copies a recording's file from [RecordingList.BUCKET] into [target] as the
     * signed-in user, so the bucket's tenant-folder policy applies. Throws on failure.
     */
    fun downloadRecording(path: String, target: java.io.File) {
        val session = session()
        val url = "${BuildConfig.SUPABASE_URL}/storage/v1/object/authenticated/${RecordingList.BUCKET}/".toHttpUrl()
            .newBuilder().addPathSegments(path).build()
        val request = Request.Builder()
            .url(url)
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .get()
            .build()
        downloadHttp.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("download from ${RecordingList.BUCKET}: ${response.code}")
            val body = response.body ?: throw IOException("download from ${RecordingList.BUCKET}: no body")
            target.parentFile?.mkdirs()
            target.outputStream().use { out -> body.byteStream().copyTo(out) }
        }
    }

    /** Blocking. Starts the transcription the site starts for its own uploads. Throws when it did not start. */
    fun startTranscription(recordingId: String) {
        callFunction("ingest-extension-recording", JSONObject().put("recording_id", recordingId)).use { response ->
            if (!response.isSuccessful) throw IOException("ingest-extension-recording: ${response.code}")
        }
    }

    /** Blocking. Tells the server what this phone finished and returns what it should ring ([RingSync]). Throws on failure. */
    fun syncRings(phone: RingSyncWire.Phone, done: List<DoneRing>): RingSyncWire.Answer =
        RingSyncWire.parse(rpc("phone_ring_sync", RingSyncWire.request(session().tenantId, phone, done)))

    /** Blocking. Reports what this phone can run and returns what waits for it ([PhoneRequests]). Throws on failure. */
    fun openPhoneRequests(deviceId: String): List<PhoneRequest> =
        PhoneRequestWire.parseOpen(rpc("phone_requests_open", PhoneRequestWire.openBody(session().tenantId, deviceId)))

    /** Blocking. Takes a request of the user's own, once. Throws on failure. */
    fun takePhoneRequest(id: String, deviceId: String): TakenRequest =
        PhoneRequestWire.parseTake(rpc("phone_request_take", PhoneRequestWire.takeBody(id, deviceId)))

    /** Blocking. The user's own Claude projects in the app's organization ([ProjectRoutes]). Throws on a failed read. */
    fun projectRoutes(): List<ProjectRoute> {
        val session = session()
        return ProjectRoutes.parse(restGet(ProjectRoutes.query(session.tenantId, session.userId)))
    }

    /** Forgets the account and what was cached for it. */
    fun signOut() {
        prefs.edit { clear() }
        VoicePreference.forget(app)
        CarmenLook.forget(app)
        PhoneRequests.forget(app)
        chats.clear()
        // Recording copies handed to other apps belong to the user who signed out.
        File(app.cacheDir, RecordingMenu.SHARED_FOLDER).deleteRecursively()
    }

    /**
     * A valid session, refreshing the access token when it is about to expire. One refresh at a
     * time across every instance: a refresh token works once, so two parallel refreshes would fail.
     */
    fun session(): Session = synchronized(REFRESH_LOCK) { currentSession() }

    private fun currentSession(): Session {
        val refresh = prefs.getString(KEY_REFRESH, null) ?: throw IOException("לא מחובר ל-AIOS")
        if (System.currentTimeMillis() > prefs.getLong(KEY_EXPIRES_AT, 0) - REFRESH_MARGIN_MS) {
            saveTokens(authRequest("refresh_token", JSONObject().put("refresh_token", refresh)), email.orEmpty())
        }
        return Session(
            accessToken = prefs.getString(KEY_ACCESS, null) ?: throw IOException("לא מחובר ל-AIOS"),
            userId = prefs.getString(KEY_USER, null).orEmpty(),
            email = email.orEmpty(),
            tenantId = prefs.getString(KEY_TENANT, null) ?: throw IOException("לא נמצא טננט"),
        )
    }

    /** POSTs JSON to an AIOS edge function as the signed-in user, or as the [session] the caller already checked. */
    fun callFunction(
        name: String,
        body: JSONObject,
        client: OkHttpClient = http,
        session: Session = session(),
    ): okhttp3.Response {
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/functions/v1/$name")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .post(body.toString().toRequestBody(JSON))
            .build()
        return client.newCall(request).execute()
    }

    /**
     * Sends a dictation recording to `transcribe-voice` as the signed-in user, in the app's
     * organization (whose names fix the words), and returns the text. Throws on failure.
     */
    fun transcribe(
        audio: java.io.File,
        name: String = ChatDictation.FILE_NAME,
        type: String = ChatDictation.CONTENT_TYPE,
    ): String {
        val session = session()
        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("tenant_id", session.tenantId)
            .addFormDataPart("audio", name, audio.asRequestBody(type.toMediaType()))
            .build()
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/functions/v1/transcribe-voice")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .post(body)
            .build()
        uploadHttp.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IOException("transcribe-voice: ${response.code} ${text.take(200)}")
            return ChatDictation.transcript(text)
        }
    }

    /** Blocking. [text] with its typing mistakes fixed ([TypingSuggestion]), in the app's organization. Throws on failure. */
    fun suggestCorrection(text: String): TypingSuggestion.Answer {
        val session = session()
        val body = TypingSuggestion.requestBody(session.tenantId, text)
        callFunction("suggest-correction", body, session = session).use { response ->
            val answer = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IOException("suggest-correction: ${response.code} ${answer.take(200)}")
            return TypingSuggestion.parse(session.tenantId, answer)
        }
    }

    /**
     * Uploads a chat picture to the user's own folder of [ChatPictures.BUCKET] as the user, so
     * the bucket's folder policies apply, and never over an existing file (the site's
     * `upsert: false`). The path and the token come from one session. Throws on failure.
     */
    fun uploadChatPicture(name: String, jpeg: ByteArray, now: Long, index: Int): TurnPicture {
        val session = session()
        if (session.userId.isEmpty()) throw IOException("לא מחובר ל-AIOS")
        val path = ChatPictures.storagePath(session.userId, name, now, index)
        store(ChatPictures.BUCKET, path, jpeg.toRequestBody(ChatPictures.CONTENT_TYPE.toMediaType()), session, uploadHttp)
        return TurnPicture(name, path, jpeg.size)
    }

    /**
     * Uploads a PDF attached in the chat, as it is, beside the chat's pictures. The brain's tools
     * find the user's last PDF by the time its name starts with. Throws on failure.
     */
    fun uploadChatPdf(name: String, pdf: java.io.File) {
        val session = session()
        if (session.userId.isEmpty()) throw IOException("לא מחובר ל-AIOS")
        val path = ChatPictures.storagePath(session.userId, name, System.currentTimeMillis(), index = 0, extension = "pdf")
        store(ChatPictures.BUCKET, path, pdf.asRequestBody("application/pdf".toMediaType()), session, uploadHttp)
    }

    /** Stores [body] at a new [path] of [bucket] as the user, never over an existing file. Throws on failure. */
    private fun store(bucket: String, path: String, body: RequestBody, session: Session, client: OkHttpClient) {
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/storage/v1/object/$bucket/$path")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .header("x-upsert", "false")
            .post(body)
            .build()

        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IOException("upload $path: ${response.code} ${response.body?.string().orEmpty().take(200)}")
            }
        }
    }

    /** Removes [paths] from [bucket] as the user, under the bucket's own policy; a missing file is skipped. */
    private fun removeFiles(bucket: String, paths: List<String>, session: Session) {
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/storage/v1/object/$bucket")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .delete(RecordingTargets.removeFilesBody(paths).toString().toRequestBody(JSON))
            .build()

        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IOException("remove from $bucket: ${response.code} ${response.body?.string().orEmpty().take(200)}")
            }
        }
    }

    /**
     * Writes rows through the REST API as the signed-in user, so row-level security applies,
     * and returns the written rows. [method] is POST (insert) or PATCH (update).
     */
    fun restWrite(method: String, query: String, body: JSONObject, prefer: String = "return=representation"): JSONArray {
        val request = restRequest(query, session().accessToken)
            .header("Prefer", prefer)
            .method(method, body.toString().toRequestBody(JSON))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IOException("$method $query: ${response.code} ${text.take(200)}")
            return JSONArray(text.ifEmpty { "[]" })
        }
    }

    private fun authRequest(grantType: String, body: JSONObject): JSONObject {
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/auth/v1/token?grant_type=$grantType")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .post(body.toString().toRequestBody(JSON))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                afterFailedAuth(grantType, response.code) { signOut() }
                throw IOException(authError(text, response.code))
            }
            return JSONObject(text)
        }
    }

    /** Under the lock [session] reads with, so it never pairs one user's token with another's id. */
    private fun saveTokens(json: JSONObject, email: String) = synchronized(REFRESH_LOCK) {
        prefs.edit {
            putString(KEY_ACCESS, json.getString("access_token"))
            putString(KEY_REFRESH, json.getString("refresh_token"))
            putLong(KEY_EXPIRES_AT, System.currentTimeMillis() + json.optLong("expires_in", 3600) * 1000)
            putString(KEY_USER, json.optJSONObject("user")?.optString("id"))
            if (email.isNotEmpty()) putString(KEY_EMAIL, email)
        }
    }

    /** The app's first organization at sign-in ([AppOrganization.signInTenant]), with its name and slug. */
    private fun signInOrganization(): Organization? {
        val userId = prefs.getString(KEY_USER, null) ?: return null
        val memberships = AppOrganization.parseMemberships(restGet(AppOrganization.membershipsQuery(userId)))
        val active = AppOrganization.parseActiveTenant(restGet(AppOrganization.activeTenantQuery(userId)))
        val tenantId = AppOrganization.signInTenant(active, memberships) ?: return null
        return memberships.firstOrNull { it.id == tenantId }
            ?: AppOrganization.parseTenant(restGet(AppOrganization.tenantQuery(tenantId)))
            ?: Organization(tenantId, "", null)
    }

    private fun storeOrganization(organization: Organization) {
        prefs.edit {
            putString(KEY_TENANT, organization.id)
            putString(KEY_TENANT_SLUG, organization.slug)
            putString(KEY_TENANT_NAME, organization.name.ifEmpty { null })
        }
    }

    /** POSTs [body] to a database function as the signed-in user and returns the reply's text. */
    private fun rpc(name: String, body: JSONObject): String {
        val request = restRequest("rpc/$name", session().accessToken)
            .post(body.toString().toRequestBody(JSON))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IOException("rpc $name: ${response.code} ${text.take(200)}")
            return text
        }
    }

    /**
     * Reads as the stored token without refreshing it: sign-in reads memberships before the app
     * has an organization, which [session] requires.
     */
    private fun restGet(query: String): JSONArray {
        val request = restRequest(query, prefs.getString(KEY_ACCESS, null)).build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("טעינת הטננט נכשלה (${response.code})")
            return JSONArray(response.body?.string() ?: "[]")
        }
    }

    /** A REST API request for [path] (a table query or `rpc/<name>`) as the user holding [accessToken]. */
    private fun restRequest(path: String, accessToken: String?): Request.Builder =
        Request.Builder()
            .url("${BuildConfig.SUPABASE_URL}/rest/v1/$path")
            .header("apikey", BuildConfig.SUPABASE_KEY)
            .header("Authorization", "Bearer $accessToken")

    private fun authError(text: String, code: Int): String {
        val message = runCatching { JSONObject(text) }.getOrNull()
            ?.let { it.optString("error_description").ifEmpty { it.optString("msg") } }
        return if (message.isNullOrEmpty()) "ההתחברות נכשלה ($code)" else message
    }

    companion object {
        private const val TAG = "AiosAccount"

        /**
         * Whether a failed refresh means the refresh token itself is bad, so the saved account
         * must go: Supabase Auth answers an invalid or revoked refresh token with 400 or 401.
         * Anything else (timeout, rate limit, server error) is temporary and keeps the account.
         */
        fun refreshTokenRejected(code: Int): Boolean = code == 400 || code == 401

        /** What a failed auth call does to the saved account: a rejected refresh token signs out. */
        fun afterFailedAuth(grantType: String, code: Int, signOut: () -> Unit) {
            if (grantType == "refresh_token" && refreshTokenRejected(code)) signOut()
        }

        /**
         * The Command Center page for [slug], or [webUrl] before an organization has one. The
         * `carmen_app=1` flag tells the site it runs in the app's web view, where it never writes
         * the website's organization (`CARMEN_APP_PARAM` in `src/lib/carmenAppWebView.ts`).
         */
        fun commandCenterUrl(webUrl: String, slug: String?): String =
            if (slug == null) webUrl else "$webUrl/t/$slug/command-center?$WEB_VIEW_FLAG"

        /**
         * supabase-js keeps its session in localStorage under `sb-<first label of its host>-auth-token`:
         * `sb-api-auth-token` on `https://api.aios.co.il`. The key matches only while [supabaseUrl]
         * is the address the web app is built with (`VITE_SUPABASE_URL`).
         */
        fun webStorageKey(supabaseUrl: String): String =
            "sb-${supabaseUrl.substringAfter("://").substringBefore('.')}-auth-token"

        /** The site's name for the flag is `CARMEN_APP_PARAM` in `src/lib/carmenAppWebView.ts`. */
        private const val WEB_VIEW_FLAG = "carmen_app=1"

        private val JSON = "application/json".toMediaType()
        private val http = OkHttpClient.Builder().callTimeout(30, TimeUnit.SECONDS).build()
        // A picture of a few megabytes on a slow mobile connection takes longer than a JSON call.
        private val uploadHttp = OkHttpClient.Builder().callTimeout(120, TimeUnit.SECONDS).build()
        // A long meeting can be hundreds of MB: no limit on the whole call, only on a stalled read.
        private val downloadHttp = OkHttpClient.Builder().readTimeout(60, TimeUnit.SECONDS).build()
        // A long recording takes minutes: no limit on the whole call, only on a connection gone silent.
        private val recordingHttp = OkHttpClient.Builder()
            .writeTimeout(60, TimeUnit.SECONDS)
            .readTimeout(120, TimeUnit.SECONDS)
            .build()
        // The server answers within its own 150 seconds, with nothing on the connection until then.
        private val callTranscriptHttp = OkHttpClient.Builder().readTimeout(160, TimeUnit.SECONDS).build()
        private const val REFRESH_MARGIN_MS = 60_000L
        const val NO_TENANT_MESSAGE = "החשבון הזה לא שייך לאף ארגון ב-AIOS. התחברו עם חשבון של הארגון, או בקשו הזמנה ממנהל הארגון."
        private val REFRESH_LOCK = Any()

        /** The per-user Carmen picks, one row per organization and user. */
        private const val CHOICES_TABLE = "carmen_user_choices"
        const val COLUMN_TENANT = "tenant_id"
        private const val COLUMN_USER = "user_id"
        const val COLUMN_VOICE = "voice"

        /** `Prefer` for an upsert that updates the row it conflicts with and returns nothing. */
        const val PREFER_UPSERT = "resolution=merge-duplicates,return=minimal"
        private const val PREFS = "aios_account"
        private const val KEY_ACCESS = "access_token"
        private const val KEY_REFRESH = "refresh_token"
        private const val KEY_EXPIRES_AT = "expires_at"
        private const val KEY_USER = "user_id"
        private const val KEY_EMAIL = "email"
        private const val KEY_TENANT = "tenant_id"
        private const val KEY_TENANT_SLUG = "tenant_slug"
        private const val KEY_TENANT_NAME = "tenant_name"
        private const val KEY_WEB_SESSION = "web_session"
        private const val KEY_PKCE_PREFIX = "pkce_"
    }
}
