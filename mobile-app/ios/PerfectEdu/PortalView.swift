import SwiftUI
import UIKit
import WebKit

struct PortalView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> PortalController { PortalController() }
    func updateUIViewController(_ controller: PortalController, context: Context) {}
}

/// Shows the live school portal and the offline demo. Files, printing and sharing use the iPhone's own screens.
final class PortalController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    static let live = "www.perfectedu.co.in"
    static let home = URL(string: "perfectedu://app/home.html")!
    private var web: WKWebView!
    private var printer: WKWebView?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Navy")
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(BundledPages(), forURLScheme: "perfectedu")
        setup.allowsInlineMediaPlayback = true
        let bridge = """
        window.PerfectEduFiles={save:(n,d)=>webkit.messageHandlers.app.postMessage({a:'save',n:n,d:d}),\
        print:h=>webkit.messageHandlers.app.postMessage({a:'print',d:h}),\
        share:(n,d,m,t)=>webkit.messageHandlers.app.postMessage({a:'share',n:n,d:d,t:t})};\
        if(!crypto.randomUUID)crypto.randomUUID=()=>'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
        """
        let content = setup.userContentController
        content.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let file = Bundle.main.url(forResource: "hooks", withExtension: "js", subdirectory: "Web"),
           let hooks = try? String(contentsOf: file, encoding: .utf8) {
            content.addUserScript(WKUserScript(source: hooks, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        content.add(WeakHandler(self), name: "app")

        web = WKWebView(frame: .zero, configuration: setup)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Navy")
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        web.load(URLRequest(url: Self.home))
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    private static func isOurs(_ url: URL) -> Bool {
        url.scheme == "perfectedu" || url.scheme == "about" || (url.scheme == "https" && url.host == live)
    }

    private func openOutside(_ url: URL) {
        guard ["https", "tel", "sms", "mailto", "whatsapp"].contains(url.scheme ?? "") else { return }
        UIApplication.shared.open(url) { [weak self] ok in
            if !ok { self?.tell("यासाठी फोनमध्ये योग्य ॲप नाही.") }
        }
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard webView === web, let url = action.request.url else { return decisionHandler(.allow) }
        if action.targetFrame?.isMainFrame == false || Self.isOurs(url) { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        openOutside(url)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        if Self.isOurs(url) { web.load(action.request) } else { openOutside(url) }
        return nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let code = (error as NSError).code
        if webView === web, code != NSURLErrorCancelled, code != 102 {
            web.load(URLRequest(url: URL(string: "perfectedu://app/offline.html")!))
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === printer else { return }
        let job = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = "PerfectEdu"
        info.outputType = .general
        job.printInfo = info
        job.printFormatter = webView.viewPrintFormatter()
        job.present(animated: true)
    }

    // MARK: Page dialogs

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "ठीक आहे", style: .default) { _ in completionHandler() })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "नाही", style: .cancel) { _ in completionHandler(false) })
        box.addAction(UIAlertAction(title: "हो", style: .default) { _ in completionHandler(true) })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let box = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        box.addTextField { $0.text = defaultText }
        box.addAction(UIAlertAction(title: "रद्द", style: .cancel) { _ in completionHandler(nil) })
        box.addAction(UIAlertAction(title: "ठीक आहे", style: .default) { _ in completionHandler(box.textFields?.first?.text ?? "") })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == Self.live || origin.protocol == "perfectedu" ? .prompt : .deny)
    }

    // MARK: Files

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let page = message.frameInfo.request.url, Self.isOurs(page),
              let body = message.body as? [String: Any], let action = body["a"] as? String,
              let text = body["d"] as? String else { return }
        if action == "print" {
            let paper = WKWebView(frame: CGRect(x: 0, y: 0, width: 794, height: 1123))
            paper.navigationDelegate = self
            printer = paper
            paper.loadHTMLString(text, baseURL: nil)
            return
        }
        let name = (body["n"] as? String ?? "PerfectEdu").components(separatedBy: CharacterSet(charactersIn: "/\\:")).joined(separator: "_")
        guard let data = Data(base64Encoded: text) else { return tell("फाइल तयार झाली नाही.") }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try data.write(to: file, options: [.atomic, .completeFileProtection]) } catch { return tell("फाइल जतन झाली नाही.") }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: file) }
        present(sheet, animated: true)
    }

    private func tell(_ text: String) {
        let box = UIAlertController(title: nil, message: text, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "ठीक आहे", style: .default))
        present(box, animated: true)
    }
}

private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

/// Serves only the pages packed inside the app (home, offline and the demo).
private final class BundledPages: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let path = url.path
        guard !path.contains(".."), let root = Bundle.main.resourceURL?.appendingPathComponent("Web"),
              let data = try? Data(contentsOf: root.appendingPathComponent(path)) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let type = path.hasSuffix(".js") ? "text/javascript" : path.hasSuffix(".css") ? "text/css" : "text/html"
        let headers = ["Content-Type": type + "; charset=utf-8", "Content-Length": String(data.count)]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
