// Recorta el sujeto de una foto y lo guarda en PNG con transparencia.
// Usa Vision, que viene con macOS 14 o superior: las fotos no salen de la computadora.
//   xcrun swiftc -O tools/recortar.swift -o /tmp/recortar
//   /tmp/recortar entrada.jpg salida.png
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count == 3 else { print("uso: recortar entrada.jpg salida.png"); exit(64) }
let entrada = URL(fileURLWithPath: args[1]), salida = URL(fileURLWithPath: args[2])
guard let imagen = CIImage(contentsOf: entrada, options: [.applyOrientationProperty: true]) else {
  print("no se pudo abrir \(args[1])"); exit(1)
}
let manejador = VNImageRequestHandler(ciImage: imagen)
let pedido = VNGenerateForegroundInstanceMaskRequest()
do {
  try manejador.perform([pedido])
  guard let r = pedido.results?.first else { print("sin sujeto en \(args[1])"); exit(2) }
  let buf = try r.generateMaskedImage(ofInstances: r.allInstances, from: manejador, croppedToInstancesExtent: false)
  try CIContext().writePNGRepresentation(
    of: CIImage(cvPixelBuffer: buf), to: salida, format: .RGBA8,
    colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
} catch { print("error: \(error)"); exit(3) }
