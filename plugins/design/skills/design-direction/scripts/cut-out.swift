// Cuts the main subject out of a photograph, on this machine, with Apple's Vision framework.
//
// Start:  swift cut-out.swift photo.jpg subject.png
// Needs:  macOS 14 or later and the Swift command line (xcode-select --install)
// The PNG keeps the photograph's size, so the cut-out sits exactly where it was.

import CoreImage
import Foundation
import Vision

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

let paths = CommandLine.arguments.dropFirst().map { URL(fileURLWithPath: $0) }
guard paths.count == 2 else { fail("usage: swift cut-out.swift <photo> <subject.png>") }

do {
    let photo = VNImageRequestHandler(url: paths[0])
    let request = VNGenerateForegroundInstanceMaskRequest()
    try photo.perform([request])
    guard let subject = request.results?.first else { fail("no subject found in \(paths[0].path)") }
    let cutOut = try subject.generateMaskedImage(
        ofInstances: subject.allInstances, from: photo, croppedToInstancesExtent: false)
    try CIContext().writePNGRepresentation(
        of: CIImage(cvPixelBuffer: cutOut), to: paths[1], format: .RGBA8,
        colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
} catch {
    fail("\(paths[0].path): \(error.localizedDescription)")
}
