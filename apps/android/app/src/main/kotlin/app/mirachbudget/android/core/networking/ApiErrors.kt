package app.mirachbudget.android.core.networking

/** 401 `SESION_INVALIDA` on an authenticated call: the session is gone, sign in again. */
class SessionExpiredException : Exception("Session expired")

/** 401 `API_KEY_INVALIDA`: the app's client key is wrong. Signing in again cannot fix it, so it is NOT a session expiry. */
class ApiKeyRejectedException : Exception("API key rejected")

/** 401 `CREDENCIALES_INVALIDAS` on a sign-in endpoint (the server never says why). */
class InvalidCredentialsException : Exception("Invalid credentials")

/** 404 on a Google token endpoint (sign-in or link): Google sign-in is switched off on the server. */
class SignInUnavailableException : Exception("Sign-in provider unavailable")

/** 429: too many attempts. */
class RateLimitedException : Exception("Rate limited")

/** 400 `NOMBRE_INVALIDO` on `PATCH /api/perfil`: the name is not 1 to 80 characters. */
class InvalidNameException : Exception("Invalid name")

/** 400 `CONFIRMACION_INVALIDA` on `DELETE /api/cuenta`: the server took the word as wrong; nothing was deleted. */
class ConfirmationRejectedException : Exception("Confirmation rejected")

/**
 * 409 `CUENTA_YA_EXISTE` on a link endpoint: the identity already owns another account. Nothing was
 * written; the person can enter that account instead (ADR-013).
 */
class AccountAlreadyExistsException : Exception("Account already exists")

/**
 * 409 `ORIGEN_INVALIDO` on `POST /api/cuenta/fusionar`: the server no longer knows the parked
 * anonymous account (merged already, expired or deleted). One code for every cause (ADR-014).
 */
class MergeOriginInvalidException : Exception("Merge origin invalid")
