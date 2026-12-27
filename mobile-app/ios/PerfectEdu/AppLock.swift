import LocalAuthentication
import SwiftUI

/// Student records stay hidden behind Face ID, Touch ID or the passcode after the app has been away.
@MainActor
final class AppLock: ObservableObject {
    @Published var isLocked: Bool
    private var leftAt: Date?
    private var asking = false

    init() { isLocked = Self.available }

    static var available: Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) }

    func wentToBackground() { leftAt = Date() }

    /// Asks again only after a real absence, so cancelling the prompt never causes a loop of prompts.
    func cameBack() async {
        guard let left = leftAt else { return }
        leftAt = nil
        guard Date().timeIntervalSince(left) > 120, Self.available else { return }
        isLocked = true
        await unlock()
    }

    func unlock() async {
        guard isLocked, !asking else { return }
        guard Self.available else { isLocked = false; return }
        asking = true
        defer { asking = false }
        let ok = (try? await LAContext().evaluatePolicy(.deviceOwnerAuthentication,
                                                        localizedReason: "शाळेची माहिती उघडण्यासाठी")) ?? false
        if ok { isLocked = false }
    }
}

struct LockScreen: View {
    @ObservedObject var lock: AppLock

    var body: some View {
        ZStack {
            Color("Navy").ignoresSafeArea()
            VStack(spacing: 20) {
                Image(systemName: "graduationcap.fill").font(.system(size: 64))
                Text("PerfectEdu").font(.largeTitle.bold())
                if lock.isLocked {
                    Button("उघडा") { Task { await lock.unlock() } }
                        .font(.headline).padding(.horizontal, 36).padding(.vertical, 14)
                        .background(.white).foregroundStyle(Color("Navy"))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                }
            }.foregroundStyle(.white)
        }
    }
}
