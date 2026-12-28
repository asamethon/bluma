// Üretildi: goldie-v4/make-configs.mjs (a-gece-play-en, r3). Elle düzenleme; üreticiyi değiştir.
export default {
  "appRoot": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots",
  "appPath": "/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-goldie-shots/goldie-v4/build/blumaYerel.app",
  "bundleId": "com.asamethon.bluma.local",
  "devices": [
    "pixel-10-pro"
  ],
  "locales": [
    "en-US"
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
      "en-US": "Read and write stories"
    },
    "developer": "D4TE Company",
    "category": "Books",
    "rating": 4.8,
    "ratingCount": "8 Ratings",
    "ageRating": "13+",
    "price": "Free",
    "description": {
      "en-US": "Free. No ads. No coins. Start a story on Bluma and read it to the end."
    }
  },
  "scenes": [
    {
      "kind": "screenshot",
      "id": "reader",
      "flow": "v4en-reader",
      "headline": {
        "en-US": "Read to the end. Free, no coins."
      },
      "subhead": {
        "en-US": "No locked chapters. No waiting."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/reader.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "song",
      "flow": "v4en-song",
      "headline": {
        "en-US": "Every chapter\nhas a song"
      },
      "subhead": {
        "en-US": "The author picks it. Listen as you read."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/song.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "premiere",
      "flow": "v4en-premiere",
      "headline": {
        "en-US": "Read with\nreaders, live"
      },
      "subhead": {
        "en-US": "Premiere chat flows in real time."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/premiere.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "paragraph",
      "flow": "v4en-paragraph",
      "headline": {
        "en-US": "Comment on the line you love"
      },
      "subhead": {
        "en-US": "See where readers stopped."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/paragraph.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "feed",
      "flow": "v4en-feed",
      "headline": {
        "en-US": "Writers and readers in the Feed"
      },
      "subhead": {
        "en-US": "Theories, quotes, new chapters."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/feed.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "loyal",
      "flow": "v4en-loyal",
      "headline": {
        "en-US": "Become a\nLoyal Reader"
      },
      "subhead": {
        "en-US": "Finish every chapter, make the list."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/loyal.png",
          "x": 0,
          "y": 0,
          "width": 1
        }
      ]
    },
    {
      "kind": "screenshot",
      "id": "questions",
      "flow": "v4en-questions",
      "headline": {
        "en-US": "Ask the author"
      },
      "subhead": {
        "en-US": "Hide your name if you like."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/questions.png",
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
      "flow": "v4en-studio",
      "headline": {
        "en-US": "Write and publish, chapter by chapter"
      },
      "subhead": {
        "en-US": "Add a song, schedule, start a premiere."
      },
      "decorations": [
        {
          "kind": "image",
          "src": "../art/a-gece-play-en/studio.png",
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
