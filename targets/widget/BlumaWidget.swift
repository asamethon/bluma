import SwiftUI
import UIKit
import WidgetKit

/// Uygulamanın App Group'a yazdığı özet. Anahtarlar uygulamadaki yazıcıyla aynı
/// (features/devtools/hooks/useWidgetTest.ts; Faz 5'te gerçek veriyle).
struct BlumaEntry: TimelineEntry {
  let date: Date
  let streakDays: Int
  let continueTitle: String?
  let continueChapter: String?
  let cover: UIImage?
}

/// App Group = "group." + uygulamanın paket kimliği. Widget'ın kimliği
/// "<uygulama>.widget" olduğu için buradan türetilir: mağaza
/// (group.com.asamethon.bluma) ve yerel build (….local) kendi grubunu kullanır.
private func sharedDefaults() -> UserDefaults? {
  guard let widgetId = Bundle.main.bundleIdentifier, widgetId.hasSuffix(".widget") else { return nil }
  return UserDefaults(suiteName: "group." + widgetId.dropLast(".widget".count))
}

/// Widget görünümü ağ beklemez: kapak zaman çizelgesi kurulurken indirilir,
/// bellek sınırı için küçültülür. İnemezse kapaksız devam edilir.
private func loadCover(_ urlString: String?) async -> UIImage? {
  guard let urlString, let url = URL(string: urlString) else { return nil }
  var request = URLRequest(url: url)
  request.timeoutInterval = 8
  guard let (data, _) = try? await URLSession.shared.data(for: request), let image = UIImage(data: data) else { return nil }
  return image.preparingThumbnail(of: CGSize(width: 160, height: 240)) ?? image
}

struct BlumaProvider: TimelineProvider {
  func placeholder(in context: Context) -> BlumaEntry {
    BlumaEntry(date: .now, streakDays: 0, continueTitle: "Son Tren", continueChapter: "11. Bölüm", cover: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (BlumaEntry) -> Void) {
    Task { completion(await currentEntry()) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BlumaEntry>) -> Void) {
    // Uygulama veri yazınca `reloadWidget` ile yeniler; ayrıca saatte bir.
    Task {
      let entry = await currentEntry()
      completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(3600))))
    }
  }

  private func currentEntry() async -> BlumaEntry {
    let defaults = sharedDefaults()
    return BlumaEntry(
      date: .now,
      streakDays: defaults?.integer(forKey: "streakDays") ?? 0,
      continueTitle: defaults?.string(forKey: "continueTitle"),
      continueChapter: defaults?.string(forKey: "continueChapter"),
      cover: await loadCover(defaults?.string(forKey: "continueCover"))
    )
  }
}

struct CoverView: View {
  let image: UIImage?

  var body: some View {
    Group {
      if let image {
        Image(uiImage: image).resizable().aspectRatio(contentMode: .fill)
      } else {
        Rectangle().fill(.quaternary)
      }
    }
    .frame(width: 44, height: 66)
    .clipShape(RoundedRectangle(cornerRadius: 6))
  }
}

struct BlumaWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: BlumaEntry

  var body: some View {
    content.containerBackground(.fill.tertiary, for: .widget)
  }

  @ViewBuilder private var content: some View {
    if family == .accessoryRectangular {
      VStack(alignment: .leading, spacing: 1) {
        Text(entry.continueTitle ?? "bluma").font(.headline).lineLimit(1)
        Text(entry.continueChapter ?? "\(entry.streakDays) gün seri").font(.caption).lineLimit(1)
      }
    } else if let title = entry.continueTitle {
      HStack(alignment: .top, spacing: 10) {
        if family != .systemSmall { CoverView(image: entry.cover) }
        VStack(alignment: .leading, spacing: 4) {
          if family == .systemSmall { CoverView(image: entry.cover) }
          Text("Okumaya devam et").font(.caption2).foregroundStyle(.secondary)
          Text(title).font(.headline).lineLimit(2)
          if let chapter = entry.continueChapter {
            Text(chapter).font(.caption).foregroundStyle(.secondary).lineLimit(2)
          }
          Spacer(minLength: 0)
          Text("\(entry.streakDays) gün seri").font(.caption2.bold())
        }
        Spacer(minLength: 0)
      }
    } else {
      VStack(alignment: .leading, spacing: 4) {
        Text("bluma").font(.headline)
        Text("\(entry.streakDays) gün").font(.title2.bold())
      }
    }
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
