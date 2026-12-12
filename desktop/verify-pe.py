"""Comprobar Authenticode y el resumen del ejecutable sin modificar la confianza del equipo."""
import sys
from pathlib import Path
import lief

for filename in sys.argv[1:]:
    binary = lief.PE.parse(Path(filename).read_bytes())
    if not binary or not binary.has_signatures or binary.verify_signature() != lief.PE.Signature.VERIFICATION_FLAGS.OK:
        raise SystemExit("Firma o contenido incorrectos: " + filename)
    print("Firma y contenido verificados: " + filename)
