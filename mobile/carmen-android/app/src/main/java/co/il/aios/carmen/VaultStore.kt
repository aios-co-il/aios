package co.il.aios.carmen

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.IOException
import java.security.KeyStore
import java.security.UnrecoverableKeyException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** The phone's key is gone, as after its screen lock was removed: the saved passwords cannot be read. */
class VaultKeyLost(cause: Throwable? = null) : IOException("The vault's key no longer exists", cause)

/**
 * Keeps the vault on this phone only: its file sits in the folder Android leaves out of backups
 * and phone transfers, and its key never leaves the Android Keystore, which uses it once for each
 * opening of the phone's lock (fingerprint, face or code).
 */
class VaultStore(context: Context) {
    private val file = AtomicFile(File(context.noBackupFilesDir, "vault.bin"))
    private val keys = KeyStore.getInstance(PROVIDER).apply { load(null) }

    private val exists get() = file.baseFile.exists()

    /** The cipher the phone's lock has to approve before [open]. Throws [VaultKeyLost] or [VaultDamaged]. */
    fun lockedCipher(): Cipher {
        val cipher = Cipher.getInstance(VaultFile.TRANSFORMATION)
        if (!exists) return cipher.apply { init(Cipher.ENCRYPT_MODE, newKey()) }

        val spec = GCMParameterSpec(VaultFile.TAG_BITS, VaultFile.phoneIv(file.readFully()))
        try {
            val key = keys.getKey(ALIAS, null) ?: throw VaultKeyLost()
            cipher.init(Cipher.DECRYPT_MODE, key, spec)
        } catch (error: KeyPermanentlyInvalidatedException) {
            throw VaultKeyLost(error)
        } catch (error: UnrecoverableKeyException) {
            throw VaultKeyLost(error)
        }
        return cipher
    }

    /** Opens the vault with the approved [cipher]; the first time, creates it empty. */
    fun open(cipher: Cipher): Pair<VaultFile, List<VaultEntry>> {
        if (exists) return VaultFile.open(file.readFully(), cipher)

        val vault = VaultFile.create(cipher)
        save(vault, emptyList())
        return vault to emptyList()
    }

    /**
     * Replaces the file as a whole: a write that fails leaves the earlier one. Reads the file back,
     * since [AtomicFile] only logs a failure to put the new one in place.
     */
    fun save(vault: VaultFile, entries: List<VaultEntry>) {
        val sealed = vault.seal(entries)
        val output = file.startWrite()
        try {
            output.write(sealed)
            output.fd.sync()
        } catch (error: IOException) {
            file.failWrite(output)
            throw error
        }
        file.finishWrite(output)

        if (!file.readFully().contentEquals(sealed)) throw IOException("The vault file was not replaced")
    }

    /** Deletes the vault and its key. */
    fun delete() {
        file.delete()
        keys.deleteEntry(ALIAS)
    }

    private fun newKey(): SecretKey {
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(VaultFile.KEY_BITS)
            .setUserAuthenticationRequired(true)
            // 0 seconds: every use needs its own approval.
            .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER).apply { init(spec) }.generateKey()
    }

    private companion object {
        const val PROVIDER = "AndroidKeyStore"
        const val ALIAS = "password-vault"
    }
}
