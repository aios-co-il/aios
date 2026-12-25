package co.il.aios.carmen

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.SecureRandom
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** The vault's file is cut short or was changed. */
class VaultDamaged(cause: Throwable? = null) : IOException("The vault file cannot be read", cause)

/**
 * The vault's file, AES-256-GCM twice: the passwords are encrypted with a random data key, and the
 * data key with the phone's key ([VaultStore]), which works only after the phone's lock is opened.
 * An open vault can therefore be saved again without asking for the lock each time.
 */
class VaultFile private constructor(private val phoneIv: ByteArray, private val lockedKey: ByteArray, private val dataKey: ByteArray) {

    /** The file's bytes holding [entries]. */
    fun seal(entries: List<VaultEntry>): ByteArray {
        val header = header()
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(dataKey, "AES"))
        cipher.updateAAD(header)
        val locked = cipher.doFinal(VaultEntries.toBytes(entries))

        return write {
            write(header)
            writeBlock(cipher.iv)
            writeBlock(locked)
        }
    }

    /** Wipes the data key; the vault is closed after this. */
    fun forget() = dataKey.fill(0)

    private fun header(): ByteArray = write {
        writeByte(VERSION)
        writeBlock(phoneIv)
        writeBlock(lockedKey)
    }

    companion object {
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val TAG_BITS = 128
        const val KEY_BITS = 256
        private const val VERSION = 1

        /** A new vault, with [phoneCipher] encrypting under the phone's key. */
        fun create(phoneCipher: Cipher): VaultFile {
            val dataKey = ByteArray(KEY_BITS / 8).also(SecureRandom()::nextBytes)
            return VaultFile(phoneCipher.iv, phoneCipher.doFinal(dataKey), dataKey)
        }

        /** The IV the phone's key needs to decrypt [file]'s data key. */
        fun phoneIv(file: ByteArray): ByteArray = read(file) {
            checkVersion()
            readBlock()
        }

        /** Opens [file] with [phoneCipher] decrypting under the phone's key. */
        fun open(file: ByteArray, phoneCipher: Cipher): Pair<VaultFile, List<VaultEntry>> = read(file) {
            checkVersion()
            val phoneIv = readBlock()
            val lockedKey = readBlock()
            val iv = readBlock()
            val locked = readBlock()

            val dataKey = try {
                phoneCipher.doFinal(lockedKey)
            } catch (error: AEADBadTagException) {
                throw VaultDamaged(error)
            }
            val vault = VaultFile(phoneIv, lockedKey, dataKey)
            val entries = try {
                val cipher = Cipher.getInstance(TRANSFORMATION)
                cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(vault.dataKey, "AES"), GCMParameterSpec(TAG_BITS, iv))
                cipher.updateAAD(vault.header())
                VaultEntries.fromBytes(cipher.doFinal(locked))
            } catch (error: GeneralSecurityException) {
                vault.forget()
                throw VaultDamaged(error)
            }
            vault to entries
        }

        private fun write(content: DataOutputStream.() -> Unit): ByteArray =
            ByteArrayOutputStream().also { DataOutputStream(it).content() }.toByteArray()

        private fun <T> read(file: ByteArray, content: DataInputStream.() -> T): T =
            DataInputStream(ByteArrayInputStream(file)).content()

        private fun DataInputStream.checkVersion() {
            if (read() != VERSION) throw VaultDamaged()
        }

        private fun DataOutputStream.writeBlock(block: ByteArray) {
            writeInt(block.size)
            write(block)
        }

        private fun DataInputStream.readBlock(): ByteArray {
            if (available() < Int.SIZE_BYTES) throw VaultDamaged()
            val size = readInt()
            if (size !in 0..available()) throw VaultDamaged()
            return ByteArray(size).also(::readFully)
        }
    }
}
