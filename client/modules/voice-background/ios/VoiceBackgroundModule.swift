import ExpoModulesCore
import UIKit

public class VoiceBackgroundModule: Module {
  private var task: UIBackgroundTaskIdentifier = .invalid

  private func finish() {
    guard task != .invalid else { return }
    UIApplication.shared.endBackgroundTask(task)
    task = .invalid
  }

  public func definition() -> ModuleDefinition {
    Name("VoiceBackground")
    Events("expired")
    AsyncFunction("begin") { () -> Bool in
      self.finish()
      self.task = UIApplication.shared.beginBackgroundTask(withName: "Glasses voice") {
        self.finish()
        self.sendEvent("expired")
      }
      return self.task != .invalid
    }.runOnQueue(.main)
    AsyncFunction("end") {
      self.finish()
    }.runOnQueue(.main)
    OnDestroy {
      DispatchQueue.main.async { self.finish() }
    }
  }
}
