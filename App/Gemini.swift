import Foundation
import Security
import UIKit

/// Puerta a Gemini. La clave la guarda el llavero del iPhone: ni la web de vídeo ni nuestro JavaScript la ven.
@MainActor
enum Gemini {
    private static let item: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "subnivel.gemini"]

    static var key: String? {
        var q = item; q[kSecReturnData as String] = true
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    private static func save(_ k: String?) -> Bool {
        SecItemDelete(item as CFDictionary)
        guard let k, !k.isEmpty else { return true }
        var q = item
        q[kSecValueData as String] = Data(k.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }

    /// Pide la clave en una ventana del sistema. Vacía = borrarla.
    static func askKey(done: @escaping (String) -> Void) {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        guard var top = scene?.keyWindow?.rootViewController else { done("error"); return }
        while let p = top.presentedViewController { top = p }
        let a = UIAlertController(title: "Clave de Gemini", message: "Se guarda solo en este iPhone. Déjala vacía para borrarla.", preferredStyle: .alert)
        a.addTextField { $0.isSecureTextEntry = true; $0.placeholder = "Pega aquí la clave"; $0.autocorrectionType = .no; $0.autocapitalizationType = .none }
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in done("cancelada") })
        a.addAction(UIAlertAction(title: "Guardar", style: .default) { [weak a] _ in
            let k = (a?.textFields?.first?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            done(save(k) ? (k.isEmpty ? "borrada" : "guardada") : "error")
        })
        top.present(a, animated: true)
    }

    /// Solo habla con el servidor de Gemini. `model` vacío = lista de modelos.
    static func call(model: String, body: String) async -> (String?, String?) {
        guard let key else { return (nil, "SIN_CLAVE") }
        guard model.range(of: "^[a-z0-9.-]*$", options: .regularExpression) != nil else { return (nil, "Modelo no válido") }
        let base = "https://generativelanguage.googleapis.com/v1beta/models"
        var r = URLRequest(url: URL(string: model.isEmpty ? base + "?pageSize=200" : "\(base)/\(model):generateContent")!)
        r.timeoutInterval = 90
        r.setValue(key, forHTTPHeaderField: "x-goog-api-key")
        if !model.isEmpty {
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = Data(body.utf8)
        }
        do {
            let (d, resp) = try await URLSession.shared.data(for: r)
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0, text = String(data: d, encoding: .utf8) ?? ""
            return code == 200 ? (text, nil) : (nil, "HTTP \(code) \(text.prefix(300))")
        } catch { return (nil, error.localizedDescription) }
    }
}
