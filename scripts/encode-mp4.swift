// Encodes a folder of PNG frames (f0000.png, f0001.png, ...) into an H.264 MP4 with AVFoundation,
// so the promo video needs no ffmpeg. Usage: encode <frames-dir> <out.mp4> <fps> <bits-per-second>
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count == 5, let fps = Int32(args[3]), let bitrate = Int(args[4]) else {
    fputs("usage: encode <frames-dir> <out.mp4> <fps> <bits-per-second>\n", stderr)
    exit(2)
}
let dir = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])
let names = try FileManager.default.contentsOfDirectory(atPath: dir.path)
    .filter { $0.hasSuffix(".png") }.sorted()
guard let first = names.first,
      let firstImage = NSImage(contentsOf: dir.appendingPathComponent(first))?
        .cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    fputs("no frames in \(dir.path)\n", stderr)
    exit(1)
}
let width = firstImage.width
let height = firstImage.height
try? FileManager.default.removeItem(at: out)

let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
let settings: [String: Any] = [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitrate,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
    ],
]
let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
])
writer.add(input)
writer.startWriting()
writer.startSession(atSourceTime: .zero)

for (i, name) in names.enumerated() {
    guard let image = NSImage(contentsOf: dir.appendingPathComponent(name))?
        .cgImage(forProposedRect: nil, context: nil, hints: nil) else {
        fputs("cannot read \(name)\n", stderr)
        exit(1)
    }
    while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.01) }
    var buffer: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
    guard let pb = buffer else { exit(1) }
    CVPixelBufferLockBaseAddress(pb, [])
    let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pb), width: width, height: height,
                        bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
                        space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    CVPixelBufferUnlockBaseAddress(pb, [])
    adaptor.append(pb, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: fps))
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed {
    fputs("encode failed: \(String(describing: writer.error))\n", stderr)
    exit(1)
}
print("wrote \(names.count) frames to \(out.path)")
