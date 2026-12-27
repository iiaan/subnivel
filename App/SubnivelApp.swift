import SwiftUI
import Translation

@main
struct SubnivelApp: App {
    var body: some Scene {
        WindowGroup { RootView() }
    }
}

struct RootView: View {
    @StateObject private var translator = Translator()
    @AppStorage("compat") private var compat = false
    // Traducción de Apple: se hace dentro del iPhone, sin claves ni servidores.
    @State private var config = TranslationSession.Configuration(
        source: Locale.Language(identifier: "en"), target: Locale.Language(identifier: "es"))

    var body: some View {
        PlayerWebView(translator: translator, compat: $compat)
            .id(compat)
            .ignoresSafeArea()
            .background(Color.black)
            .statusBarHidden()
            .persistentSystemOverlays(.hidden)
            .translationTask(config) { session in await translator.run(session) }
    }
}

/// Cola de textos por traducir. El resultado se guarda para no repetir trabajo.
@MainActor
final class Translator: ObservableObject {
    private struct Job { let text: String; let done: (String?, String?) -> Void }
    private var jobs: [Job] = []
    private var cache: [String: String] = [:]

    func translate(_ text: String, done: @escaping (String?, String?) -> Void) {
        if let hit = cache[text] { done(hit, nil); return }
        jobs.append(Job(text: text, done: done))
        // Lo que ya no está en pantalla no hace falta traducirlo.
        while jobs.count > 12 { jobs.removeFirst().done(nil, "Demasiadas palabras a la vez") }
    }

    func run(_ session: TranslationSession) async {
        do { try await session.prepareTranslation() } catch { print("prepareTranslation:", error) }
        while !Task.isCancelled {
            guard !jobs.isEmpty else { try? await Task.sleep(nanoseconds: 40_000_000); continue }
            let job = jobs.removeFirst()
            do {
                let out = try await session.translate(job.text).targetText
                cache[job.text] = out
                job.done(out, nil)
            } catch { job.done(nil, error.localizedDescription) }
        }
    }
}
