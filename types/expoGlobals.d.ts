// Expo'nun küresel tipleri (process.env.EXPO_PUBLIC_*, RN web stilleri vb.).
// `expo start` aynı referansı gitignore'lu expo-env.d.ts'e yazar; o dosya
// olsa da olmasa da tsc aynı girdiyle çalışsın diye referans burada da durur
// (OTA betiği, CI, temiz ağaç). package.json'a betik eklemek fingerprint'i
// değiştirdiği için bu yol seçildi.
/// <reference types="expo/types" />
