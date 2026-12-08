Pod::Spec.new do |s|
  s.name = 'VoiceBackground'
  s.version = '1.0.0'
  s.summary = 'iOS background time for glasses voice requests'
  s.homepage = 'https://expo.dev'
  s.license = { :type => 'MIT' }
  s.author = 'Ochko'
  s.platform = :ios, '16.4'
  s.source = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
