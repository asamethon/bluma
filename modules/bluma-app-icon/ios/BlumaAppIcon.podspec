Pod::Spec.new do |s|
  s.name           = 'BlumaAppIcon'
  s.version        = '1.0.0'
  s.summary        = 'Alternatif uygulama ikonu (sezon ikonları)'
  s.description    = 'UIApplication alternateIconName sarmalayıcısı; ikonlar asset catalog\'da (plugins/withAppIcons.js).'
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
