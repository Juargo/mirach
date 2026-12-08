import SwiftUI

/// Decides what the person sees from the session's `phase`: the single place that
/// turns "who is signed in" into a screen.
struct RootView: View {
    let environment: AppEnvironment.Dependencies
    /// Bumping this restarts the `.task(id:)` below, so retry stays structured.
    @State private var retryCount = 0

    var body: some View {
        content
            .task(id: retryCount) {
                // Nothing to validate when the build itself is broken.
                guard environment.configurationProblem == nil else { return }
                await environment.session.start()
            }
    }

    @ViewBuilder
    private var content: some View {
        if environment.configurationProblem != nil {
            ConfigurationErrorView()
        } else {
            switch environment.session.phase {
            case .validating:
                StatusView(message: "Verificando tu sesión… la primera vez puede tardar hasta un minuto.")
            case .signedOut:
                SignInView(
                    viewModel: SignInViewModel(
                        api: environment.api, session: environment.session,
                        googleSignIn: environment.googleSignIn,
                        onAccountCreated: { environment.onboarding.accountCreatedHere(userId: $0) }
                    ),
                    notice: environment.session.signedOutNotice
                )
            case .signedIn(let userId):
                // Entering ANOTHER existing account from Perfil changes the user id: the tabs are
                // rebuilt so none keeps the previous account's data. Linking keeps the same id.
                SignedInView(environment: environment, userId: userId).id(userId)
            case .connectionFailed:
                VStack(spacing: MirachSpacing.m) {
                    Text("Problema de conexión. Revisa tu conexión e inténtalo de nuevo.")
                        .mirachText(.cuerpo)
                        .multilineTextAlignment(.center)
                    Button("Reintentar") { retryCount += 1 }
                        .prominentButton()
                }
                .padding(MirachSpacing.l)
            case .misconfigured:
                ConfigurationErrorView()
            }
        }
    }
}

private struct StatusView: View {
    let message: String

    var body: some View {
        VStack(spacing: MirachSpacing.s) {
            ProgressView()
            Text(message)
                .mirachText(.cuerpo)
                .multilineTextAlignment(.center)
                .foregroundStyle(Color.Mirach.Base.mutedForeground)
        }
        .padding(MirachSpacing.l)
    }
}
