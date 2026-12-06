package app.mirachbudget.android.core.session

import java.time.Instant
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class EncryptedSessionStoreTest {
    private class MapBlobStorage : BlobStorage {
        var value: String? = null
        override fun read() = value
        override fun write(value: String) { this.value = value }
        override fun remove() { value = null }
    }

    private val key: SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    private val storage = MapBlobStorage()
    private val backupStorage = MapBlobStorage()
    private val store = EncryptedSessionStore(storage, AesGcmCipher { key }, backupStorage)
    private val anonymous = Session("tok-anon-456", "u-anon", Instant.parse("2027-12-01T00:00:00Z"), isAnonymous = true)
    private val session = Session("tok-secret-123", "u-1", Instant.parse("2026-12-01T00:00:00Z"))

    @Test
    fun emptyStoreHasNoSession() {
        assertNull(store.load())
    }

    @Test
    fun savedSessionRoundTrips() {
        store.save(session)

        assertEquals(session, store.load())
    }

    @Test
    fun theTokenIsNeverStoredInTheClear() {
        store.save(session)

        val stored = checkNotNull(storage.value)
        assertFalse(stored.contains("tok-secret-123"))
        assertFalse(java.util.Base64.getDecoder().decode(stored).decodeToString().contains("tok-secret-123"))
    }

    @Test
    fun saveReplacesAndEachWriteUsesAFreshIv() {
        store.save(session)
        val first = storage.value
        store.save(session)

        assertNotEquals(first, storage.value)
        assertEquals(session, store.load())
    }

    @Test
    fun clearRemovesTheSession() {
        store.save(session)

        store.clear()

        assertNull(store.load())
        assertNull(storage.value)
    }

    @Test
    fun tamperedDataLoadsAsNoSession() {
        store.save(session)
        val bytes = java.util.Base64.getDecoder().decode(checkNotNull(storage.value))
        bytes[bytes.lastIndex] = (bytes.last() + 1).toByte()
        storage.value = java.util.Base64.getEncoder().encodeToString(bytes)

        assertNull(store.load())
    }

    @Test
    fun dataWrittenWithAnotherKeyLoadsAsNoSession() {
        store.save(session)
        val otherKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

        assertNull(EncryptedSessionStore(storage, AesGcmCipher { otherKey }, backupStorage).load())
    }

    @Test
    fun garbageAndNonJsonPlaintextLoadAsNoSession() {
        storage.value = "%%% not base64 %%%"
        assertNull(store.load())

        storage.value = java.util.Base64.getEncoder().encodeToString(AesGcmCipher { key }.encrypt("not json".toByteArray()))
        assertNull(store.load())
    }

    // --- anonymous account (ADR-013)

    @Test
    fun theAnonymousFlagRoundTrips() {
        store.save(anonymous)

        assertEquals(anonymous, store.load())
        assertEquals(true, store.load()?.isAnonymous)
    }

    @Test
    fun aSessionStoredByAnEarlierVersionLoadsAsNotAnonymous() {
        val old = """{"token":"tok-old","userId":"u-1","expiresAt":"2026-12-01T00:00:00Z"}"""
        storage.value = java.util.Base64.getEncoder().encodeToString(AesGcmCipher { key }.encrypt(old.toByteArray()))

        assertEquals(Session("tok-old", "u-1", Instant.parse("2026-12-01T00:00:00Z"), isAnonymous = false), store.load())
    }

    @Test
    fun withoutAParkedSessionTheBackupIsEmpty() {
        store.save(session)

        assertNull(store.loadAnonymousBackup())
    }

    @Test
    fun theParkedSessionRoundTripsEncryptedInItsOwnSlot() {
        store.saveAnonymousBackup(anonymous)

        assertEquals(anonymous, store.loadAnonymousBackup())
        assertNull(store.load())
        assertNull(storage.value)
        val stored = checkNotNull(backupStorage.value)
        assertFalse(stored.contains("tok-anon-456"))
        assertFalse(java.util.Base64.getDecoder().decode(stored).decodeToString().contains("tok-anon-456"))
    }

    @Test
    fun clearNeverTouchesTheParkedSession() {
        store.save(session)
        store.saveAnonymousBackup(anonymous)

        store.clear()

        assertNull(store.load())
        assertEquals(anonymous, store.loadAnonymousBackup())
    }

    @Test
    fun clearingTheParkedSessionKeepsTheCurrentOne() {
        store.save(session)
        store.saveAnonymousBackup(anonymous)

        store.clearAnonymousBackup()

        assertNull(store.loadAnonymousBackup())
        assertNull(backupStorage.value)
        assertEquals(session, store.load())
    }

    @Test
    fun anUnreadableParkedSessionLoadsAsNone() {
        backupStorage.value = "%%% not base64 %%%"

        assertNull(store.loadAnonymousBackup())
    }

    @Test
    fun cipherRoundTripsBytes() {
        val cipher = AesGcmCipher { key }
        val encrypted = cipher.encrypt("hello".toByteArray())

        assertTrue(encrypted.size > "hello".length)
        assertArrayEquals("hello".toByteArray(), cipher.decrypt(encrypted))
    }

    @Test
    fun cipherRejectsTooShortInput() {
        assertThrows(Exception::class.java) { AesGcmCipher { key }.decrypt(ByteArray(3)) }
    }
}
