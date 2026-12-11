Pod::Spec.new do |s|
  s.name           = 'BlumaSelectionMenu'
  s.version        = '1.0.0'
  s.summary        = 'Okuyucunun seçim menüsü: iOS tarafında yalnız binary yetenek sabiti'
  s.description    = 'Seçilebilir metnin kendisi yamalı react-native-uitextview; bu modül JS\'e tek metin bölümünün (3.11.2) binary\'de olduğunu bildirir.'
  s.license        = 'MIT'
  s.author         = 'Bluma'
  s.homepage       = 'https://bluma-dc10e.web.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
