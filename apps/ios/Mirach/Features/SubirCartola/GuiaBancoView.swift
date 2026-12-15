import SwiftUI

/// The five banks; choosing one pushes its steps.
struct GuiaBancoListView: View {
    let api: any MirachAPI
    let origen: OrigenGuiaBanco

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.s) {
                Text("Elige tu banco para ver los pasos.")
                    .mirachText(.cuerpo)
                    .foregroundStyle(Color.Mirach.Base.mutedForeground)
                ForEach(GuiaBanco.all) { guide in
                    NavigationLink(value: guide) {
                        HStack {
                            Text(guide.bank)
                            Spacer()
                            Image(systemName: "chevron.right").accessibilityHidden(true)
                        }
                    }
                    .secondaryButton()
                    .accessibilityIdentifier("guia.bank.\(guide.id)")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(SubirCartolaViewModel.guideLink)
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(for: GuiaBanco.self) { GuiaBancoStepsView(guide: $0, api: api, origen: origen) }
    }
}

/// The numbered steps of one bank.
struct GuiaBancoStepsView: View {
    let guide: GuiaBanco
    let api: any MirachAPI
    let origen: OrigenGuiaBanco

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MirachSpacing.m) {
                ForEach(Array(guide.steps.enumerated()), id: \.offset) { index, step in
                    Text("\(index + 1). \(step)")
                        .mirachText(.cuerpo)
                        .foregroundStyle(Color.Mirach.Base.foreground)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(.horizontal, MirachSpacing.l)
            .padding(.vertical, MirachSpacing.m)
            .accessibilityIdentifier("guia.steps")
        }
        .background(Color.Mirach.Base.background.ignoresSafeArea(.all))
        .navigationTitle(guide.bank)
        .navigationBarTitleDisplayMode(.inline)
        // S4: each time the steps of a bank are opened; a lost event changes nothing.
        .task { await api.registrar(guide.openedEvent(from: origen)) }
    }
}
