import AVFoundation
import AppKit
import ImageIO
let a = CommandLine.arguments, n = 24, cols = 6
var ims: [CGImage] = []; var labels: [String] = []
if a[1].hasSuffix("gif") {
  let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!, c = CGImageSourceGetCount(s)
  print("gif frames", c)
  for i in 0..<min(n, c) { let k = i * c / min(n, c); if let im = CGImageSourceCreateImageAtIndex(s, k, nil) { ims.append(im); labels.append("\(k)") } }
} else {
  let asset = AVURLAsset(url: URL(fileURLWithPath: a[1])), d = CMTimeGetSeconds(asset.duration)
  print("dauer", d, "groesse", asset.tracks(withMediaType: .video).first?.naturalSize ?? .zero, "fps", asset.tracks(withMediaType: .video).first?.nominalFrameRate ?? 0)
  let g = AVAssetImageGenerator(asset: asset); g.appliesPreferredTrackTransform = true; g.requestedTimeToleranceBefore = .zero; g.requestedTimeToleranceAfter = .zero
  let from = a.count > 3 ? Double(a[3])! : 0, to = a.count > 4 ? Double(a[4])! : d
  for i in 0..<n { let t = from + (to - from) * Double(i) / Double(n); if let im = try? g.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) { ims.append(im); labels.append(String(format: "%.2f", t)) } }
}
let w = 330, h = w * ims[0].height / ims[0].width, rows = (ims.count + cols - 1) / cols
let ctx = CGContext(data: nil, width: w * cols, height: h * rows, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false)
for (i, im) in ims.enumerated() { let x = i % cols * w, y = h * (rows - 1 - i / cols); ctx.draw(im, in: CGRect(x: x, y: y, width: w, height: h)); (labels[i] as NSString).draw(at: NSPoint(x: x + 6, y: y + 6), withAttributes: [.foregroundColor: NSColor.yellow, .font: NSFont.boldSystemFont(ofSize: 22)]) }
try! NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .jpeg, properties: [.compressionFactor: 0.8])!.write(to: URL(fileURLWithPath: a[2]))
