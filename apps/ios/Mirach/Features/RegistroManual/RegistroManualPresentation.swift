import Foundation

/// The words of «Registrar a mano» (screens 06, 07, 41, 42, 43). The server's own `message` is never
/// shown: each `code` has a text here, so the wording stays the app's.
enum RegistroManualPresentation {
    static let saved = "Movimiento guardado"
    static let deleted = "Movimiento eliminado"

    static let dateInFuture = "La fecha no puede ser futura."
    static let descriptionMissing = "Escribe una descripción."
    static let descriptionTooLong = "La descripción es demasiado larga."
    static let amountMissing = "Escribe un monto mayor que cero."
    static let amountInvalid = "Revisa el monto: debe ser un número entero mayor que cero."
    static let amountTooBig = "El monto es demasiado grande."
    static let categoryMissing = "Elige una categoría."
    static let categoryGone = "Esa categoría ya no está disponible. Elige otra."

    static func failed(connection: Bool) -> String {
        connection
            ? "No pudimos guardar el movimiento. Revisa tu conexión e inténtalo de nuevo."
            : "No pudimos guardar el movimiento. Inténtalo de nuevo."
    }

    static let deleteAction = "Eliminar movimiento"
    static let deleteTitle = "¿Eliminar este movimiento?"
    static let deleteMessage = "Se quitará de tus movimientos y del cálculo del mes. No se puede deshacer."
    static let deleteConfirm = "Eliminar"
    static let deleteGone = "Ese movimiento ya no existe."

    static func deleteFailed(connection: Bool) -> String {
        connection
            ? "No pudimos eliminar el movimiento. Revisa tu conexión e inténtalo de nuevo."
            : "No pudimos eliminar el movimiento. Inténtalo de nuevo."
    }
}

extension RegistroManualViewModel {
    /// The field a 400 `code` names and the text to show there; `nil` is a problem no field explains
    /// (`BODY_INVALIDO` is the app's own bug, an unknown code is a newer server).
    static func mark(forCode code: String) -> (field: Field, text: String)? {
        switch code {
        case "FECHA_FUTURA": (.fecha, RegistroManualPresentation.dateInFuture)
        case "DESCRIPCION_VACIA": (.descripcion, RegistroManualPresentation.descriptionMissing)
        case "DESCRIPCION_LARGA": (.descripcion, RegistroManualPresentation.descriptionTooLong)
        case "MONTO_OVERFLOW": (.monto, RegistroManualPresentation.amountTooBig)
        case "MONTO_INVALIDO", "MONTO_NEGATIVO", "SIN_MONTOS": (.monto, RegistroManualPresentation.amountInvalid)
        case "CATEGORIA_FUERA_DE_CATALOGO", "BUCKET_CATEGORIA_NO_CONCUERDA":
            (.categoria, RegistroManualPresentation.categoryGone)
        default: nil
        }
    }
}
