import SwiftUI

@main
struct PerfectEduApp: App {
    @StateObject private var lock = AppLock()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Navy").ignoresSafeArea()
                PortalView().ignoresSafeArea(.container, edges: .bottom)
                if lock.isLocked || phase != .active { LockScreen(lock: lock) }
            }
            .task { await lock.unlock() }
            .onChange(of: phase) { newPhase in
                if newPhase == .background { lock.wentToBackground() }
                if newPhase == .active { Task { await lock.cameBack() } }
            }
        }
    }
}
