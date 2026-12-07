import Combine
import ExpoModulesCore
import MusicKit

/// Katalogda bulunamayan şarkı (ör. bölge dışı, kaldırılmış).
final class SongNotFoundException: GenericException<String> {
  override var reason: String { "Apple Music kataloğunda şarkı bulunamadı: \(param)" }
}

/**
 v4 bölüm şarkısı için Apple Music köprüsü (yalnız iOS).

 Developer token'ı MusicKit kendisi üretir (App ID'de MusicKit App Service
 açık olmalı); uygulamaya JWT gerekmez. Simülatörde çalma güvenilir değildir,
 gerçek cihazda Apple Music'e girişli hesapla denenir.
 */
public class BlumaMusicKitModule: Module {
  private var stateObserver: AnyCancellable?
  /// Son `play` edilen şarkının süresi (sn); MusicBar'daki süre ve ilerleme için.
  private var currentDuration: TimeInterval = 0

  public func definition() -> ModuleDefinition {
    Name("BlumaMusicKit")
    Events("onPlaybackStateChange")

    AsyncFunction("authorizationStatus") { () -> String in
      Self.describe(MusicAuthorization.currentStatus)
    }

    AsyncFunction("requestAuthorization") { () async -> String in
      Self.describe(await MusicAuthorization.request())
    }

    AsyncFunction("subscriptionStatus") { () async -> [String: Bool] in
      guard let subscription = try? await MusicSubscription.current else {
        return ["canPlayCatalogContent": false, "canBecomeSubscriber": false]
      }
      return [
        "canPlayCatalogContent": subscription.canPlayCatalogContent,
        "canBecomeSubscriber": subscription.canBecomeSubscriber,
      ]
    }

    /// Şarkı kullanıcının bölgesindeki katalogda var ve çalınabilir mi? Yetki yoksa
    /// ya da istek başarısızsa `false`: çağıran YouTube yoluna düşer.
    AsyncFunction("canPlay") { (songId: String) async -> Bool in
      let request = MusicCatalogResourceRequest<Song>(matching: \.id, equalTo: MusicItemID(songId))
      guard let song = try? await request.response().items.first else { return false }
      return song.playParameters != nil
    }

    /// Çalan şarkının konumu ve süresi (sn). Çalmıyorsa konum 0 olabilir.
    AsyncFunction("progress") { () -> [String: Double] in
      [
        "time": ApplicationMusicPlayer.shared.playbackTime,
        "duration": self.currentDuration,
      ]
    }.runOnQueue(.main)

    /// `songId`: Apple Music katalog kimliği (iTunes Search `trackId`).
    AsyncFunction("play") { (songId: String) async throws in
      let request = MusicCatalogResourceRequest<Song>(matching: \.id, equalTo: MusicItemID(songId))
      guard let song = try await request.response().items.first else {
        throw SongNotFoundException(songId)
      }
      self.currentDuration = song.duration ?? 0
      try await MainActor.run {
        ApplicationMusicPlayer.shared.queue = [song]
      }
      try await ApplicationMusicPlayer.shared.prepareToPlay()
      try await ApplicationMusicPlayer.shared.play()
    }

    AsyncFunction("pause") {
      ApplicationMusicPlayer.shared.pause()
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      ApplicationMusicPlayer.shared.stop()
    }.runOnQueue(.main)

    OnStartObserving {
      self.stateObserver = ApplicationMusicPlayer.shared.state.objectWillChange
        .receive(on: DispatchQueue.main)
        .sink { [weak self] _ in
          // objectWillChange değişiklikten ÖNCE gelir: değeri bir sonraki turda oku.
          DispatchQueue.main.async {
            self?.sendEvent("onPlaybackStateChange", [
              "status": Self.describePlayback(ApplicationMusicPlayer.shared.state.playbackStatus),
            ])
          }
        }
    }

    OnStopObserving {
      self.stateObserver?.cancel()
      self.stateObserver = nil
    }
  }

  private static func describe(_ status: MusicAuthorization.Status) -> String {
    switch status {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    @unknown default: return "unknown"
    }
  }

  private static func describePlayback(_ status: MusicKit.MusicPlayer.PlaybackStatus) -> String {
    switch status {
    case .playing: return "playing"
    case .paused: return "paused"
    case .stopped: return "stopped"
    case .interrupted: return "interrupted"
    case .seekingForward, .seekingBackward: return "seeking"
    @unknown default: return "unknown"
    }
  }
}
