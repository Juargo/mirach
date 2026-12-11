import Foundation
import Testing
@testable import Mirach

struct IngresosPresentationTests {
    @Test func countsUseTheSingularForOne() {
        #expect(IngresosPresentation.count(1) == "1 movimiento")
        #expect(IngresosPresentation.count(0) == "0 movimientos")
        #expect(IngresosPresentation.count(4) == "4 movimientos")
    }

    @Test func spokenIncomeSaysIncomeAndNeverSpend() {
        #expect(Format.spokenIncome(1_650_000) == "Ingreso de $1.650.000")
        #expect(Format.spokenIncome(0) == "Sin ingreso")
        #expect(Format.spokenIncome(-5_000) == "Ajuste negativo de $5.000")
    }

    @Test func theRowReadsDescriptionAmountDateAndOrigin() {
        let income = SampleData.ingresosSeptiembre.transacciones[0]
        #expect(IngresosPresentation.rowLabel(income) == "SUELDO EMPRESA. Ingreso de $1.650.000. 3 oct. Banco de Chile")
    }

    @Test func anIgnoredIncomeSaysItDoesNotCountInTheTotals() {
        var income = SampleData.ingresosSeptiembre.transacciones[0]
        income.ignorado = true
        #expect(IngresosPresentation.rowLabel(income)
            == "SUELDO EMPRESA. Ingreso de $1.650.000. 3 oct. Banco de Chile. ignorado, no cuenta en los totales")
    }

    @Test func anOverdraftCreditSaysItDoesNotCountInTheTotals() {
        var income = SampleData.ingresosSeptiembre.transacciones[0]
        income.sobregiro = true
        #expect(IngresosPresentation.rowLabel(income)
            == "SUELDO EMPRESA. Ingreso de $1.650.000. 3 oct. Banco de Chile. sobregiro, no cuenta en los totales")
        income.ignorado = true
        #expect(IngresosPresentation.rowLabel(income).hasSuffix(
            ". ignorado, no cuenta en los totales. sobregiro, no cuenta en los totales"
        ))
        #expect(IngresosPresentation.overdraftMark == "Sobregiro")
    }

    @Test func theHeaderReadsTotalAndCount() {
        #expect(IngresosPresentation.headerLabel(SampleData.ingresosSeptiembre) == "Ingreso. Ingreso de $1.720.000. 2 movimientos")
    }

    @Test func theVisibleFiguresCarryTheSignTheVoiceSays() {
        #expect(Format.income(1_650_000) == "+$1.650.000")
    }
}
