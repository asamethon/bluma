// Üretildi: goldie-v4/make-configs.mjs (c-dergi). Elle düzenleme; üreticiyi değiştir.
export default {
  "appRoot": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots",
  "appPath": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots/goldie-v4/build/blumaYerel.app",
  "bundleId": "com.asamethon.bluma.local",
  "devices": [
    "iphone-6.9"
  ],
  "locales": [
    "tr"
  ],
  "appearance": "light",
  "frame": {
    "variant": "17-pro-silver"
  },
  "theme": {
    "background": "linear-gradient(180deg, #F7F2E8 0%, #F3ECDD 100%)",
    "headlineColor": "#211D2C",
    "subheadColor": "#686171",
    "fontFamily": "\"Merriweather\", Georgia, serif",
    "copyHeightRatio": 0.27,
    "deviceWidthRatio": 0.8,
    "layout": "offset"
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
          "src": "../art/c-dergi/reader.png",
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
          "src": "../art/c-dergi/song.png",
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
        "tr": "Yeni bölümü okurlarla\naynı anda oku"
      },
      "subhead": {
        "tr": "Prömiyerde sohbet canlı akar."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/c-dergi/premiere.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    }
  ]
};
