Pod::Spec.new do |s|
  s.name           = 'BlumaMusicKit'
  s.version        = '0.1.0'
  s.summary        = 'Bölüm şarkısını Apple Music (MusicKit) ile çalar'
  s.description    = 'v4 bölüm şarkısı: izin, abonelik durumu ve ApplicationMusicPlayer ile çalma.'
  s.license        = 'MIT'
  s.author         = 'Bluma'
  s.homepage       = 'https://bluma-dc10e.web.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'MusicKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
