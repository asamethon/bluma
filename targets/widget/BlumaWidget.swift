import SwiftUI
import WidgetKit

/// Uygulamanın App Group'a yazdığı özet (anahtarlar Faz 5'te kesinleşir).
struct BlumaEntry: TimelineEntry {
  let date: Date
  let streakDays: Int
  let continueTitle: String?
}

/// App Group = "group." + uygulamanın paket kimliği. Widget'ın kimliği
/// "<uygulama>.widget" olduğu için buradan türetilir: mağaza
/// (group.com.asamethon.bluma) ve yerel build (….local) kendi grubunu kullanır.
private func sharedDefaults() -> UserDefaults? {
  guard let widgetId = Bundle.main.bundleIdentifier, widgetId.hasSuffix(".widget") else { return nil }
  return UserDefaults(suiteName: "group." + widgetId.dropLast(".widget".count))
}

struct BlumaProvider: TimelineProvider {
  func placeholder(in context: Context) -> BlumaEntry {
    BlumaEntry(date: .now, streakDays: 0, continueTitle: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (BlumaEntry) -> Void) {
    completion(currentEntry())
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BlumaEntry>) -> Void) {
    // Uygulama veri yazınca `reloadWidget` ile yeniler; ayrıca saatte bir.
    completion(Timeline(entries: [currentEntry()], policy: .after(.now.addingTimeInterval(3600))))
  }

  private func currentEntry() -> BlumaEntry {
    let defaults = sharedDefaults()
    return BlumaEntry(
      date: .now,
      streakDays: defaults?.integer(forKey: "streakDays") ?? 0,
      continueTitle: defaults?.string(forKey: "continueTitle")
    )
  }
}

struct BlumaWidgetView: View {
  let entry: BlumaEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("bluma").font(.headline)
      Text("\(entry.streakDays) gün").font(.title2.bold())
      if let title = entry.continueTitle {
        Text(title).font(.caption).lineLimit(2)
      }
    }
    .containerBackground(.fill.tertiary, for: .widget)
  }
}

@main
struct BlumaWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BlumaWidget", provider: BlumaProvider()) { entry in
      BlumaWidgetView(entry: entry)
    }
    .configurationDisplayName("Bluma")
    .description("Okuma serin ve kaldığın hikâye.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
  }
}
