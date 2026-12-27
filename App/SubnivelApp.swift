import SwiftUI
import Translation
import WebKit

@main
struct SubnivelApp: App {
    var body: some Scene {
        WindowGroup { RootView() }
    }
}

/// Da acceso a la web desde fuera de la vista, para avisarla al salir y al volver.
@MainActor
final class Bridge: ObservableObject {
    weak var web: WKWebView?
    @Published var generation = 0   // al subir, se vuelve a crear el reproductor

    func send(_ event: String) {
        web?.evaluateJavaScript("globalThis.__subnivelApp?.('\(event)')", in: nil, in: .defaultClient) { _ in }
    }
}

struct RootView: View {
    @StateObject private var translator = Translator()
    @StateObject private var bridge = Bridge()
    @Environment(\.scenePhase) private var phase
    @AppStorage("compat2") private var compat = true
    @State private var ready = false
    @State private var wasInBackground = false
    // Traducción de Apple: se hace dentro del iPhone, sin claves ni servidores.
    @State private var config = TranslationSession.Configuration(
        source: Locale.Language(identifier: "en"), target: Locale.Language(identifier: "es"))

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if ready {
                PlayerWebView(translator: translator, bridge: bridge, compat: $compat)
                    .id("\(compat)-\(bridge.generation)")
                    .ignoresSafeArea()
            } else {
                ProgressView().tint(.white)
            }
        }
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
        .translationTask(config) { session in await translator.run(session) }
        .task {
            await WebFiles.update()      // como mucho 4 segundos; sin conexión sigue con lo que tiene
            ready = true
        }
        .onChange(of: phase) { _, now in
            if now == .background {
                wasInBackground = true
                let id = UIApplication.shared.beginBackgroundTask()
                bridge.send("bg")
                DispatchQueue.main.asyncAfter(deadline: .now() + 1) { UIApplication.shared.endBackgroundTask(id) }
            } else if now == .active, wasInBackground {
                wasInBackground = false
                bridge.send("fg")
            }
        }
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
