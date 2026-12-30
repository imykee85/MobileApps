Pod::Spec.new do |s|
  s.name           = 'EclipseTap'
  s.version        = '1.0.0'
  s.summary        = 'The firm tap and light ticks of the Create menu'
  s.description    = 'Feedback generators that stay ready while a finger is down'
  s.license        = 'UNLICENSED'
  s.author         = 'Cosmos Labs AI'
  s.homepage       = 'https://eclipse.cosmoslabsai.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
