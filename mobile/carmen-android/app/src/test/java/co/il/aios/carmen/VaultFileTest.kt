package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test
import java.security.GeneralSecurityException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** The phone's Keystore key is stood in for by an ordinary AES key. */
class VaultFileTest {
    private val phoneKey = newKey()
    private val entries = listOf(VaultEntry("בנק", "test-סוד-1"), VaultEntry("gmail", "test-2\"\\"))

    private fun newKey(): SecretKey = KeyGenerator.getInstance("AES").apply { init(VaultFile.KEY_BITS) }.generateKey()

    private fun encrypting() = Cipher.getInstance(VaultFile.TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, phoneKey) }

    private fun decrypting(file: ByteArray, key: SecretKey = phoneKey) = Cipher.getInstance(VaultFile.TRANSFORMATION).apply {
        init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(VaultFile.TAG_BITS, VaultFile.phoneIv(file)))
    }

    @Test
    fun `a saved vault opens with the phone's key, and again after another save`() {
        val file = VaultFile.create(encrypting()).seal(entries)
        val (vault, opened) = VaultFile.open(file, decrypting(file))
        assertEquals(entries, opened)

        val saved = vault.seal(entries.take(1))
        assertEquals(entries.take(1), VaultFile.open(saved, decrypting(saved)).second)
    }

    @Test
    fun `the file shows neither names nor passwords, and never repeats`() {
        val vault = VaultFile.create(encrypting())
        val file = vault.seal(entries)
        assertFalse("test" in String(file, Charsets.ISO_8859_1))
        assertFalse("gmail" in String(file, Charsets.ISO_8859_1))
        assertFalse(file.contentEquals(vault.seal(entries)))
    }

    @Test
    fun `another key does not open it`() {
        val file = VaultFile.create(encrypting()).seal(entries)
        assertThrows(GeneralSecurityException::class.java) { VaultFile.open(file, decrypting(file, newKey())) }
    }

    @Test
    fun `a changed or cut file is refused`() {
        val file = VaultFile.create(encrypting()).seal(entries)
        val changed = file.clone().also { it[it.size - 1] = (it.last() + 1).toByte() }
        assertThrows(VaultDamaged::class.java) { VaultFile.open(changed, decrypting(file)) }
        assertThrows(VaultDamaged::class.java) { VaultFile.open(file.copyOf(file.size - 1), decrypting(file)) }
        assertThrows(VaultDamaged::class.java) { VaultFile.phoneIv(ByteArray(0)) }
    }
}
