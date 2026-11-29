cask "opentrack" do
  version "2.0.0"
  sha256 "0286720c6504ca1f55ab30783fd2c2bc67690bf0a0c1d946db8f3345379db049"

  url "https://github.com/JagguDada01/OpenTrack/releases/download/v#{version}/OpenTrack.dmg"
  name "OpenTrack"
  desc "High-fidelity modern music streaming and offline desktop player"
  homepage "https://github.com/JagguDada01/OpenTrack"

  depends_on arch: :arm64
  depends_on macos: :ventura

  app "OpenTrack.app"

  zap trash: [
    "~/Library/Application Support/opentrack",
    "~/Library/Preferences/com.jagjeet.opentrack.plist",
    "~/Library/Saved Application State/com.jagjeet.opentrack.savedState",
  ]
end
