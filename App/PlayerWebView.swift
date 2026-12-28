import SwiftUI
import WebKit

struct PlayerWebView: UIViewRepresentable {
    let translator: Translator
    let bridge: Bridge
    @Binding var compat: Bool

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true          // sin esto iOS abre su reproductor y tapa los subtítulos
        c.mediaTypesRequiringUserActionForPlayback = []
        c.allowsPictureInPictureMediaPlayback = false
        c.defaultWebpagePreferences.preferredContentMode = .desktop
        c.websiteDataStore = .default()             // la sesión la guarda iOS; la app nunca lee la contraseña

        let content = c.userContentController
        if compat {
            content.addUserScript(WKUserScript(source: WebFiles.text("compat.js"), injectionTime: .atDocumentStart,
                                               forMainFrameOnly: false, in: .page))
        }
        let js = WebFiles.text("overlay.js")
            .replacingOccurrences(of: "\"__DICT__\"", with: Self.quoted(WebFiles.text("dict.txt")))
            .replacingOccurrences(of: "\"__FREQ__\"", with: Self.quoted(Self.file("freq", "txt")))
            .replacingOccurrences(of: "\"__VERSION__\"", with: "\(WebFiles.version)")
            .replacingOccurrences(of: "\"__COMPAT__\"", with: compat ? "true" : "false")
        // Mundo aislado: la página de vídeo no puede ver ni tocar nuestro código.
        content.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: .defaultClient))
        content.addScriptMessageHandler(context.coordinator, contentWorld: .defaultClient, name: "app")

        let v = WKWebView(frame: .zero, configuration: c)
        v.customUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
        v.isOpaque = false
        v.backgroundColor = .black
        v.scrollView.backgroundColor = .black
        v.scrollView.contentInsetAdjustmentBehavior = .never
        v.allowsBackForwardNavigationGestures = true
        v.uiDelegate = context.coordinator
        v.navigationDelegate = context.coordinator
        v.isInspectable = true
        context.coordinator.web = v
        bridge.web = v
        v.load(URLRequest(url: Coordinator.home))
        return v
    }

    func updateUIView(_ v: WKWebView, context: Context) {}

    static func file(_ name: String, _ ext: String) -> String {
        guard let u = Bundle.main.url(forResource: name, withExtension: ext),
              let s = try? String(contentsOf: u, encoding: .utf8) else { fatalError("Falta \(name).\(ext)") }
        return s
    }
    static func quoted(_ s: String) -> String {
        let d = try! JSONEncoder().encode([s])
        return String(String(data: d, encoding: .utf8)!.dropFirst().dropLast())
    }

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandlerWithReply, WKUIDelegate, WKNavigationDelegate {
        static let home = URL(string: "https://www.netflix.com/browse")!
        let parent: PlayerWebView
        weak var web: WKWebView?
        private var healthy = false
        init(_ p: PlayerWebView) { parent = p }

        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage,
                                   replyHandler: @escaping (Any?, String?) -> Void) {
            guard let b = m.body as? [String: Any], let op = b["op"] as? String else { replyHandler(nil, "Mensaje no válido"); return }
            let text = b["text"] as? String ?? ""
            switch op {
            case "tr": parent.translator.translate(text) { out, err in replyHandler(out, out == nil ? (err ?? "Sin traducción") : nil) }
            case "copy": UIPasteboard.general.string = text; replyHandler(true, nil)
            case "ready": healthy = true; replyHandler(true, nil)
            case "home": web?.load(URLRequest(url: Self.home)); replyHandler(true, nil)
            case "aiStatus": replyHandler(Gemini.key != nil, nil)
            case "aiKey": Gemini.askKey { replyHandler($0, nil) }
            case "ai":
                let model = b["model"] as? String ?? ""
                Task { let (out, err) = await Gemini.call(model: model, body: text); replyHandler(out, err) }
            case "compat": replyHandler(true, nil); parent.compat.toggle()
            default: replyHandler(nil, "Orden desconocida")
            }
        }

        // Los enlaces que abrirían otra pestaña se abren aquí mismo.
        func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction,
                     windowFeatures: WKWindowFeatures) -> WKWebView? {
            w.load(a.request); return nil
        }

        // No saltar a la app oficial ni a la App Store.
        func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            let s = a.request.url?.scheme ?? ""
            decisionHandler(["https", "http", "about", "blob", "data"].contains(s) ? .allow : .cancel)
        }

        // Si una actualización descargada no arranca en 10 segundos, se deshace sola.
        func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
                guard let self, !self.healthy, self.web != nil else { return }
                if WebFiles.discardDownloaded() { self.parent.bridge.generation += 1 }
            }
        }

        func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }
    }
}
