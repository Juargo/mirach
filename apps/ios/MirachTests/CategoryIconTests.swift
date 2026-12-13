import Testing
import UIKit
@testable import Mirach

struct CategoryIconTests {
    @Test func everyAllowedValueHasItsOwnSymbolThatExistsOnThisSystem() {
        #expect(CategoryIcon.allowedValues == [
            "shopping-cart", "car", "bus", "pill", "heart-pulse", "house", "zap", "credit-card", "shopping-bag",
            "package", "tv", "coffee", "utensils", "piggy-bank", "trending-up", "paw-print", "book", "shirt",
            "plane", "gift", "smartphone", "dumbbell", "arrow-left-right", "circle-help",
        ])
        for value in CategoryIcon.allowedValues {
            let symbol = CategoryIcon.symbol(for: value)
            #expect(symbol != CategoryIcon.generic, "\(value) fell back to the generic symbol")
            #expect(UIImage(systemName: symbol) != nil, "\(value) maps to a missing symbol \(symbol)")
        }
    }

    /// CLA-11 dropped these (issue #159): rows saved before still carry them, so they keep their
    /// symbol and spoken name, but the picker no longer offers them.
    @Test func aRetiredValueStillDrawsItsSymbolButIsNotOffered() {
        for value in ["fuel", "wifi", "graduation-cap", "shield", "bike", "gamepad-2"] {
            let symbol = CategoryIcon.symbol(for: value)
            #expect(symbol != CategoryIcon.generic, "\(value) fell back to the generic symbol")
            #expect(UIImage(systemName: symbol) != nil, "\(value) maps to a missing symbol \(symbol)")
            #expect(CategoryIcon.label(for: value) != nil)
            #expect(!CategoryIcon.allowedValues.contains(value))
        }
    }

    @Test func aNullOrUnknownIconGetsTheGenericSymbolWithoutError() {
        #expect(CategoryIcon.symbol(for: nil) == CategoryIcon.generic)
        #expect(CategoryIcon.symbol(for: "rocket") == CategoryIcon.generic)
        #expect(UIImage(systemName: CategoryIcon.generic) != nil)
    }
}
