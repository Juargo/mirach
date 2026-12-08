import Foundation
import Testing
@testable import Mirach

/// The month reading next to the summary (S1, S2): same period, same stale-answer guard, silent failure.
@MainActor
struct ResumenLecturaViewModelTests {
    @Test func loadsTheReadingAlongsideTheSummaryForTheSamePeriod() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setLecturaResult(.success(SampleData.lectura("2026-09")))
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()

        #expect(viewModel.state == .loaded(SampleData.mes("2026-09")))
        #expect(viewModel.lectura == SampleData.lectura("2026-09"))
        #expect(api.lecturaCalls == api.resumenCalls)
        #expect(api.lecturaCalls == [nil])
    }

    @Test func everyFetchAsksForTheReadingWithThePeriodOfTheSummary() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")), periodosResult: .success([]))
        api.setLecturaResult(.success(SampleData.lectura("2026-09")))
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()
        await viewModel.refresh()
        await viewModel.retry()
        api.setResumenResult(.success(SampleData.mes("2026-08")))
        api.setLecturaResult(.success(SampleData.lectura("2026-08")))
        await viewModel.select(Periodo("2026-08")!)

        #expect(api.resumenCalls == [nil, Periodo("2026-09"), Periodo("2026-09"), Periodo("2026-08")])
        #expect(api.lecturaCalls == api.resumenCalls)
        #expect(viewModel.lectura == SampleData.lectura("2026-08"))
    }

    @Test func aFailingReadingLeavesTheMonthLoadedWithoutIt() async {
        for error: any Error in [APIError.plusRequired(message: "x"), APIError.badStatus(503), URLError(.timedOut)] {
            let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
            api.setLecturaResult(.failure(error))
            let viewModel = ResumenViewModel(api: api)

            await viewModel.load()

            #expect(viewModel.state == .loaded(SampleData.mes("2026-09")))
            #expect(viewModel.lectura == nil)
        }
    }

    @Test func aFailingSummaryKeepsItsFailureWhateverTheReadingSays() async {
        let api = FakeMirachAPI(resumenResult: .failure(URLError(.notConnectedToInternet)))
        api.setLecturaResult(.success(SampleData.lectura("2026-09")))
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()

        #expect(viewModel.state == .failed(.connection))
        #expect(viewModel.lectura == nil)
    }

    @Test func aReadingForAnotherMonthIsNotShown() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setLecturaResult(.success(SampleData.lectura("2026-08")))
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()

        #expect(viewModel.lectura == nil)
    }

    @Test func switchingMonthHidesTheOldReadingWhileTheNewOneLoads() async {
        let api = SlowAPI()
        let viewModel = ResumenViewModel(api: api)
        await viewModel.load()
        #expect(viewModel.lectura == SampleData.lectura("2026-09"))

        let switching = Task { await viewModel.select(Periodo("2026-08")!) }
        await api.waitUntilPending()

        #expect(viewModel.state == .loading)
        #expect(viewModel.lectura == nil)
        api.release(with: SampleData.mes("2026-08"))
        await switching.value
        #expect(viewModel.lectura == SampleData.lectura("2026-08"))
    }

    @Test func aFailedRefreshKeepsTheMonthAndItsReading() async {
        let api = FakeMirachAPI(resumenResult: .success(SampleData.mes("2026-09")))
        api.setLecturaResult(.success(SampleData.lectura("2026-09")))
        let viewModel = ResumenViewModel(api: api)
        await viewModel.load()
        api.setResumenResult(.failure(URLError(.timedOut)))
        api.setLecturaResult(.failure(URLError(.timedOut)))

        await viewModel.refresh()

        #expect(viewModel.state == .loaded(SampleData.mes("2026-09")))
        #expect(viewModel.lectura == SampleData.lectura("2026-09"))
    }

    @Test func aLateReadingForAnOlderChoiceDoesNotOverwriteTheNewerOne() async {
        let api = SlowAPI()
        let viewModel = ResumenViewModel(api: api)
        await viewModel.load()

        let first = Task { await viewModel.select(Periodo("2026-07")!) }
        await api.waitUntilPending()
        api.hold = false
        await viewModel.select(Periodo("2026-08")!)
        api.release(with: SampleData.mes("2026-07"))
        await first.value

        #expect(viewModel.state == .loaded(SampleData.mes("2026-08")))
        #expect(viewModel.lectura == SampleData.lectura("2026-08"))
    }
}
