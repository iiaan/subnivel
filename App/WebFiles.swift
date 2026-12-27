import CryptoKit
import Foundation

/// Subtítulos, niveles y diccionario. Vienen dentro de la app, y al abrirla se cambian
/// por los de GitHub si hay una versión más nueva. Así no hay que reinstalar.
enum WebFiles {
    struct Manifest: Codable { let version: Int; let api: Int; let files: [String: String] }

    /// Lo que esta app sabe hacer. Una versión que pida más necesita reinstalar y se ignora.
    static let api = 1
    private static let base = URL(string: "https://raw.githubusercontent.com/iiaan/subnivel/main/App/")!
    private static var folder: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("web")
    }

    static var bundled: Manifest { try! JSONDecoder().decode(Manifest.self, from: bundledData("manifest.json")) }
    static var downloaded: Manifest? {
        guard let d = try? Data(contentsOf: folder.appendingPathComponent("manifest.json")),
              let m = try? JSONDecoder().decode(Manifest.self, from: d),
              m.api <= api, m.version > bundled.version else { return nil }
        return m
    }
    static var version: Int { (downloaded ?? bundled).version }

    static func text(_ name: String) -> String {
        if let m = downloaded, let hash = m.files[name],
           let d = try? Data(contentsOf: folder.appendingPathComponent(name)), sha(d) == hash,
           let s = String(data: d, encoding: .utf8) { return s }
        return String(data: bundledData(name), encoding: .utf8)!
    }

    static func update() async {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 3
        c.timeoutIntervalForResource = 4
        c.requestCachePolicy = .reloadIgnoringLocalCacheData
        let net = URLSession(configuration: c)
        do {
            let raw = try await get("manifest.json", net)
            let m = try JSONDecoder().decode(Manifest.self, from: raw)
            guard m.api <= api, m.version > version, m.version != UserDefaults.standard.integer(forKey: "badVersion") else { return }
            var got: [String: Data] = [:]
            for (name, hash) in m.files {
                let d = try await get(name, net)
                guard sha(d) == hash else { return }     // descarga a medias o copia antigua: otra vez será
                got[name] = d
            }
            try? FileManager.default.removeItem(at: folder)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            for (name, d) in got { try d.write(to: folder.appendingPathComponent(name), options: .atomic) }
            try raw.write(to: folder.appendingPathComponent("manifest.json"), options: .atomic)
        } catch { print("Actualización:", error) }
    }

    /// Si la versión descargada no arranca, se borra y se vuelve a la que trae la app.
    static func discardDownloaded() -> Bool {
        guard let m = downloaded else { return false }
        UserDefaults.standard.set(m.version, forKey: "badVersion")
        try? FileManager.default.removeItem(at: folder)
        return true
    }

    private static func get(_ name: String, _ net: URLSession) async throws -> Data {
        let (d, r) = try await net.data(from: base.appendingPathComponent(name))
        guard (r as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return d
    }
    private static func sha(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }
    private static func bundledData(_ name: String) -> Data {
        let u = Bundle.main.url(forResource: (name as NSString).deletingPathExtension, withExtension: (name as NSString).pathExtension)
        guard let u, let d = try? Data(contentsOf: u) else { fatalError("Falta \(name)") }
        return d
    }
}
