import Foundation
import Testing

/// App Store requirements that live in the built bundle: the privacy manifest and the
/// export-compliance key. The unit tests run hosted inside the app, so `Bundle.main`
/// is the app bundle.
struct PrivacyManifestTests {
    private func manifest() throws -> [String: Any] {
        let url = try #require(
            Bundle.main.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"),
            "PrivacyInfo.xcprivacy is not bundled in the app"
        )
        let data = try Data(contentsOf: url)
        return try #require(
            try PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any]
        )
    }

    @Test
    func declaresThatTheAppDoesNotUseNonExemptEncryption() {
        #expect(Bundle.main.object(forInfoDictionaryKey: "ITSAppUsesNonExemptEncryption") as? Bool == false)
    }

    @Test
    func declaresNoTracking() throws {
        let manifest = try manifest()
        #expect(manifest["NSPrivacyTracking"] as? Bool == false)
        #expect((manifest["NSPrivacyTrackingDomains"] as? [String]) == [])
    }

    /// The app reads a picked file's size (`.fileSizeKey`), which is not a required-reason
    /// API (only timestamps, disk space, boot time, user defaults and active keyboards are),
    /// and it uses none of those. If this fails, a required-reason API was declared or added:
    /// check the reason code against Apple's list before changing the expectation.
    @Test
    func declaresNoRequiredReasonApis() throws {
        let declared = try #require(try manifest()["NSPrivacyAccessedAPITypes"] as? [[String: Any]])
        #expect(declared.isEmpty)
    }

    /// Purchase history is the one type with a second purpose: RevenueCat (ADR-012) also uses
    /// it for the sales statistics of its dashboard, so its documentation asks every app that
    /// ships the SDK to declare Analytics next to App Functionality. It is linked to the user
    /// because the SDK is configured with the Mirach user id. Product interaction is the
    /// product events the app sends to the Mirach API (ADR-011 §2, #389): stored with the
    /// user id and used only for Analytics.
    @Test
    func declaresTheCollectedDataTypesLinkedToTheUserAndNeverForTracking() throws {
        let collected = try #require(try manifest()["NSPrivacyCollectedDataTypes"] as? [[String: Any]])
        let appFunctionality = ["NSPrivacyCollectedDataTypePurposeAppFunctionality"]
        let purposes: [String: [String]] = [
            "NSPrivacyCollectedDataTypeName": appFunctionality,
            "NSPrivacyCollectedDataTypeEmailAddress": appFunctionality,
            "NSPrivacyCollectedDataTypeUserID": appFunctionality,
            "NSPrivacyCollectedDataTypeOtherFinancialInfo": appFunctionality,
            "NSPrivacyCollectedDataTypePurchaseHistory": appFunctionality + ["NSPrivacyCollectedDataTypePurposeAnalytics"],
            "NSPrivacyCollectedDataTypeProductInteraction": ["NSPrivacyCollectedDataTypePurposeAnalytics"],
        ]
        let types = collected.compactMap { $0["NSPrivacyCollectedDataType"] as? String }
        #expect(Set(types) == Set(purposes.keys))
        #expect(types.count == Set(types).count, "a data type is declared twice")
        for entry in collected {
            let type = entry["NSPrivacyCollectedDataType"] as? String ?? ""
            #expect(entry["NSPrivacyCollectedDataTypeLinked"] as? Bool == true)
            #expect(entry["NSPrivacyCollectedDataTypeTracking"] as? Bool == false)
            #expect(entry["NSPrivacyCollectedDataTypePurposes"] as? [String] == purposes[type])
        }
    }
}
