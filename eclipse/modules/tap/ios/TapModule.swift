import AVFoundation
import ExpoModulesCore
import UIKit

// The taps you feel on a hold of Create. expo-haptics 58 waits for the app's own work to end before it fires (expo/expo#55695) and makes a new generator for every tap.
// These are kept, are made ready when the finger comes down, and are handed to the main thread during the call itself.
public class TapModule: Module {
  public func definition() -> ModuleDefinition {
    Name("EclipseTap")

    Function("ready") {
      DispatchQueue.main.async { Taps.shared.ready() }
    }
    Function("thud") {
      DispatchQueue.main.async { Taps.shared.thud() }
    }
    Function("tick") {
      DispatchQueue.main.async { Taps.shared.tick() }
    }
  }
}

@MainActor
final class Taps {
  static let shared = Taps()
  private let heavy = UIImpactFeedbackGenerator(style: .heavy)
  private let light = UISelectionFeedbackGenerator()

  func ready() {
    // Without this the phone keeps every tap silent while an app has the microphone open.
    try? AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
    heavy.prepare()
  }
  func thud() {
    heavy.impactOccurred(intensity: 1)
    light.prepare()
  }
  func tick() {
    light.selectionChanged()
    light.prepare()
  }
}
