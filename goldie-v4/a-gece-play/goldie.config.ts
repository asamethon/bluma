// Üretildi: goldie-v4/make-configs.mjs (a-gece-play). Elle düzenleme; üreticiyi değiştir.
export default {
  "appRoot": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots",
  "appPath": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots/goldie-v4/build/blumaYerel.app",
  "bundleId": "com.asamethon.bluma.local",
  "devices": [
    "pixel-10-pro"
  ],
  "locales": [
    "tr"
  ],
  "appearance": "dark",
  "frame": {
    "variant": "17-pro-silver"
  },
  "theme": {
    "background": "linear-gradient(180deg, #0E0B16 0%, #1B1530 45%, #2A2540 100%)",
    "headlineColor": "#F6E3C4",
    "subheadColor": "#B9AAED",
    "fontFamily": "\"Merriweather\", Georgia, serif",
    "copyHeightRatio": 0.25,
    "deviceWidthRatio": 0.84,
    "layout": "hero"
  },
  "store": {
    "name": "Bluma",
    "subtitle": {
      "tr": "Ücretsiz aşk romanı, fanfic"
    },
    "developer": "D4TE Company",
    "category": "Books",
    "rating": 4.8,
    "ratingCount": "8 Ratings",
    "ageRating": "13+",
    "price": "Free",
    "description": {
      "tr": "Ücretsiz. Reklamsız. Jetonsuz. Bluma’da bir hikâyeye başladıysan sonuna kadar okursun."
    }
  },
  "scenes": [
    {
      "kind": "screenshot",
      "id": "reader",
      "flow": "v4-reader",
      "headline": {
        "tr": "Sonuna kadar oku. Ücretsiz, jetonsuz."
      },
      "subhead": {
        "tr": "Kilitli bölüm yok, bekleme yok."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/reader.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "song",
      "flow": "v4-song",
      "headline": {
        "tr": "Her bölümün bir şarkısı var"
      },
      "subhead": {
        "tr": "Yazar seçer, sen okurken dinle."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/song.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "premiere",
      "flow": "v4-premiere",
      "headline": {
        "tr": "Okurlarla\naynı anda oku"
      },
      "subhead": {
        "tr": "Prömiyerde sohbet canlı akar."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/premiere.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "paragraph",
      "flow": "v4-paragraph",
      "headline": {
        "tr": "Sevdiğin cümleye yorum bırak"
      },
      "subhead": {
        "tr": "Okurlar hangi satırda durdu, gör."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/paragraph.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "feed",
      "flow": "v4-feed",
      "headline": {
        "tr": "Yazarlar ve okurlar Akış’ta"
      },
      "subhead": {
        "tr": "Teoriler, alıntılar, yeni bölümler."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/feed.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "loyal",
      "flow": "v4-loyal",
      "headline": {
        "tr": "Hikâyenin Sadık Okuru ol"
      },
      "subhead": {
        "tr": "Her bölümü bitir, listeye gir."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/loyal.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "questions",
      "flow": "v4-questions",
      "headline": {
        "tr": "Yazarına soru sor"
      },
      "subhead": {
        "tr": "İstersen adını gizle."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/questions.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ],
      "layout": "hero-below"
    },
    {
      "kind": "screenshot",
      "id": "studio",
      "flow": "v4-studio",
      "headline": {
        "tr": "Yaz, bölüm bölüm yayınla"
      },
      "subhead": {
        "tr": "Şarkı ekle, planla, prömiyer başlat."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play/studio.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ],
      "layout": "hero-below"
    }
  ],
  "android": {
    "appPath": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots/goldie-v4/build/bluma-local.apk",
    "applicationId": "com.d4tecompany.bluma.local"
  }
};
